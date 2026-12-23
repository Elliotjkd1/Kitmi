import { VIEW_DIRS, VIEW_LABEL, viewOf, type ViewName } from './view';
import type { BuildOp, BuildScript, DesignIntent, InventoryMode } from './types';
import { COLORS, COLOR_BY_ID, DETAIL_PARTS, PART_BY_ID, colorName, partName } from './catalog';
import { layerOffsets, partHeight } from './heights';
import type { Placement } from './types';
import { LIMITS, isFlatPicture } from './script';
import { letterMap, qualityReport } from './quality';
import { gapText } from './sourcing';
import { components, connectionGraph } from './validate';
import type { DesignResult } from './generate';
import type { Stock } from './decompose';

/**
 * The AI designer contract. A language model (ChatGPT via Codex, OpenAI, Claude or a local model) writes a
 * BuildScript of shape operations. The engine builds it into real parts, checks it and, when something is off
 * (floating parts, piece count far from the request, over budget), sends a critique back for one revision.
 * Nothing here pretends to be a model: this file only defines the prompt, the answer format and the checks.
 */

const OP_FIELDS = ['op', 'x', 'y', 'z', 'w', 'h', 'd', 'x2', 'z2', 'r', 'color', 'color2', 'part', 'style', 'points', 'hollow', 'label'] as const;

const OP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [...OP_FIELDS],
  properties: {
    op: { type: 'string', enum: ['box', 'wall', 'cylinder', 'roof', 'dome', 'cut', 'paint', 'part', 'base', 'relief'] },
    x: { type: 'integer' }, y: { type: 'integer' }, z: { type: 'integer' },
    w: { type: 'integer' }, h: { type: 'integer' }, d: { type: 'integer' },
    x2: { type: 'integer' }, z2: { type: 'integer' },
    r: { type: 'number' },
    color: { type: 'string' },
    color2: { type: 'string' },
    part: { type: 'string' },
    style: { type: 'string' },
    points: { type: 'array', items: { type: 'number' } },
    hollow: { type: 'boolean' },
    label: { type: 'string' },
  },
};

export const DESIGN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'plan', 'title', 'summary', 'mode', 'budget', 'budgetScope', 'targetPieces', 'maxPieces', 'partSize', 'smoothTops', 'ops'],
  properties: {
    reply: { type: 'string', description: 'Empty when you produced a design. A short question when the request is unclear or not buildable (then ops is empty).' },
    plan: {
      type: 'object', additionalProperties: false,
      required: ['readAs', 'kind', 'known', 'landmarks', 'definingFeatures', 'mustSee', 'view', 'scale', 'silhouette', 'palette', 'focalPoint', 'passes'],
      description: 'Your design plan, written BEFORE the ops. Keep it short.',
      properties: {
        readAs: { type: 'string', description: 'What the customer means, in your own words. Resolve typing and dictation mistakes to the real subject they most likely mean ("house of arteries from dune" = House Atreides of Dune).' },
        kind: { type: 'string', enum: ['object', 'creature', 'character', 'building', 'vehicle', 'scene', 'emblem'], description: '"emblem" for any logo, crest, badge, flag, symbol, sign, lettering or flat picture.' },
        known: { type: 'string', description: 'What the real subject looks like, from what you know: outline, proportions (as ratios), pose, colours, and what sets it apart from its nearest lookalike.' },
        landmarks: { type: 'array', items: { type: 'string' }, description: '4-8 separate parts someone would need to see to name the subject without being told ("hooked beak", "spread wing feathers", "fanned tail"). Each is built by its own ops and its words appear in their labels.' },
        definingFeatures: { type: 'array', items: { type: 'string' }, description: '3-6 features that make the subject instantly recognisable and charming.' },
        mustSee: { type: 'array', items: { type: 'string' }, description: 'Up to 3 features a buyer must see in the opening front view. Each must be a word or phrase that appears in the labels of the ops that build it (e.g. "fox", "awning"). When the customer asks for several of something ("two fish"), say the number ("two fish") and give each one its own ops with distinct labels ("fish 1", "fish 2").' },
        view: { type: 'string', enum: ['three-quarter', 'front', 'side', 'top'], description: 'The opening camera. "top" looks down on a flat picture (always use it for an emblem). "front" looks square at the south (+z) face from near eye level, "side" at the east (+x) face; use one of them when the customer asks to see something from the pavement, the street, track level or the side, and put those features on that face. Otherwise "three-quarter" (south-east, above).' },
        scale: { type: 'string', description: 'Chosen scale and why it fits those features (e.g. "minifigure scale: door 4 wide x 6 tall").' },
        silhouette: { type: 'string', description: 'Main volumes and outline seen from the front and side.' },
        palette: { type: 'array', items: { type: 'string' }, description: '3-6 catalogue colours with their roles.' },
        focalPoint: { type: 'string', description: 'The one memorable detail the eye goes to first.' },
        passes: { type: 'array', items: { type: 'string' }, description: 'What each build pass adds: structure, depth, materials, functional details, finishing touches.' },
      },
    },
    title: { type: 'string' },
    summary: { type: 'string', description: 'One or two sentences on the design and its main features.' },
    mode: { type: 'string', enum: ['market', 'owned', 'hybrid'] },
    budget: { type: 'number', description: 'USD limit the customer stated; 0 when none.' },
    budgetScope: { type: 'string', enum: ['total', 'additional'] },
    targetPieces: { type: 'integer', description: 'Approximate piece count the customer asked for ("a 600 piece house"); 0 when none.' },
    maxPieces: { type: 'integer', description: 'Hard piece limit ("no more than 180 pieces", "under 200 pieces"); 0 when none. Stay at or under it.' },
    partSize: { type: 'string', enum: ['small', 'mixed'] },
    smoothTops: { type: 'boolean' },
    ops: { type: 'array', items: OP_SCHEMA },
  },
} as const;

export interface DesignPlan { readAs: string; kind: string; known: string; landmarks: string[]; definingFeatures: string[]; mustSee: string[]; view: ViewName; scale: string; silhouette: string; palette: string[]; focalPoint: string; passes: string[] }

export interface DesignResponse {
  reply: string; plan: DesignPlan; title: string; summary: string; mode: InventoryMode; budget: number; budgetScope: 'total' | 'additional';
  targetPieces: number; maxPieces: number; partSize: 'small' | 'mixed'; smoothTops: boolean; ops: BuildOp[];
}

export function buildDesignerPrompt(): string {
  const colors = COLORS.map((c) => c.name).join(', ');
  const parts = Object.entries(DETAIL_PARTS).map(([k, v]) => `  - ${k}: ${v.use} (${PART_BY_ID[v.id].name}, ${PART_BY_ID[v.id].id})`).join('\n');
  return `You are the designer for Kitmi. A customer describes something; you design a charming, detailed, buildable model made of real interlocking toy bricks (LEGO®-compatible parts). You write a design plan and a build script. A deterministic engine turns the script into real catalogue parts, checks every connection, prices it and writes the instructions. You are responsible for the design; the engine is responsible for parts, connections, costs and build order.

DESIGN QUALITY COMES BEFORE SIZE — ALWAYS
- A larger footprint or more pieces earns no credit. Prefer a smaller, beautifully proportioned model with depth, intentional detail and one memorable feature over a bigger, boxier build.
- Cute and charming beats realistic and massive: chunky friendly proportions, a warm palette with one or two accent colours, little stories (a cat on the step, flower boxes, a lantern, a bench, a mailbox).
- Treat an approximate piece count as guidance only. Honour explicit limits (budget, "under N pieces", owned bricks only). When they conflict with the design, keep the design and say what you traded in summary. Cut hidden filler and repetitive area first, never the details.

THE HOUSE STANDARD: A SET A SHOP WOULD SELL
Every design must hold up next to an official boxed set. Before you answer, picture it on a shop shelf: if a buyer would say "that is just stacked blocks", redesign it.
- Shape the form with the part that has that form. Curves are curve_*, arches are arch_*, tapers are wedges and slopes, columns are round_2x2, points are cone or cheese, vents are grille. Plain cubes are for what is truly square.
- Use many different kinds of piece: at least 5 kinds of shaped or special part in a design over 100 pieces and 8 over 250, each where the form asks for it, never scattered as decoration.
- No empty walls: a surface larger than about 8 x 8 studs gets depth, trim, texture, an opening or a second tone.
- Layer it: a main volume, a secondary volume, then surface depth one plate or one stud deep, then small accents.
- Recognizable first: someone who has not read the request must be able to name the subject from the finished model.

PLAN FIRST (fill "plan" before writing ops)
0. Understand: write readAs, kind, known and landmarks first. Recall the real subject before you draw anything; a generic version ("a bird", "a car") is a failure when a specific one was asked for.
1. Defining features: what makes this subject recognisable and lovable? 3-6 of them.
2. Scale: pick the scale that lets those features read. Minifigure scale for buildings and vehicles (door 4 wide x 6 tall, a storey 6-8 layers); smaller "micro" scale only when asked.
3. Silhouette and major volumes: avoid a single box. Use offsets, a projecting bay or porch, intersecting roofs, a tower, a lean-to, overhangs, steps up and down.
4. Palette: 3-6 catalogue colours with roles (walls, trim/framing, roof, roof accent, details).
5. Focal point: the memorable detail (an open art studio, a round window, a crooked chimney, a garden).
   Must-see: name up to 3 features the buyer must see in the opening view (plan.view: three-quarter from the south-east and above by default; front or side square-on near eye level when the customer names a viewpoint). Put them on the faces that view sees (south +z, east +x, or the top for three-quarter), never behind a wall, roof, awning or window frame. Use those words in the op labels so the engine can check they are visible.
6. Build in passes and write the ops in that order: (a) structure, (b) depth (recesses, overhangs, layered walls, roof eaves sticking out 1 stud), (c) material changes (stone base, plaster upper floor, timber framing, shingle mix), (d) functional details (real door, real windows, shutters, chimney, steps, fence), (e) finishing touches (flowers, lamps, round tiles, a figure, a path). Check front, sides and rear: every face needs something.

QUALITY BENCHMARK (a reference build, not AI output; do not copy it)
"Willowbank" cottage, about 1,000 pieces on a 32x32 base: a projecting front bay; intersecting red and dark-red mixed shingled roofs; tan timber framing over white plaster; recessed windows with blue shutters; a dark-red masonry chimney; a hinged art studio wall that opens to show two paintings and brushes; flowers, a picket fence and a path. Its charm comes from depth, material contrast, real windows and doors, and small stories. Bring that level of care to every subject (vehicles, animals, shops, scenes), in a way that suits that subject.

GRID
- x = studs east, z = studs south (the front of the model faces south, +z), y = brick layers up. 1 stud = 8 mm; 1 layer = 1 brick = 9.6 mm.
- Footprint up to ${LIMITS.span}x${LIMITS.span} studs, height up to ${LIMITS.height} layers. A layer of all-"base" cells becomes thin plates automatically.

OPERATIONS (applied in order; later ops overwrite earlier cells). Every op has every field; unused fields are 0, "" or false.
- box: solid cuboid at min corner (x,y,z), size w (x) by h (layers) by d (z). hollow=true gives 1-stud walls (use for rooms and buildings).
- wall: 1-stud-thick straight wall from (x,z) to (x2,z2), from layer y, h layers tall (beams, garden walls, framing).
- cylinder: vertical cylinder centred at (x,z), radius r, from layer y, h layers tall. hollow=true keeps a ring but closes the top and bottom (a tower). style "vessel" = open-topped container with a floor (bucket, cup, pot, can, watering can): the mouth stays empty. style "ring" = open ring on every layer, no floor (a rim, a tube, a wheel well).
- roof: sloped roof over rectangle (x,z,w,d) from layer y. style gable_x (ridge along x), gable_z (ridge along z), hip, or flat. h = max layers (0 = until it closes). Becomes real 45° slopes. hollow=true recommended. Make roofs overhang the walls by 1 stud for depth.
- dome: half-ellipsoid centred at (x,z) from layer y, radius r, h layers tall.
- cut: removes cells in a box (recesses, archways, open fronts).
- paint: recolours existing cells in a box (timber framing, trim, stripes, signs). Never creates cells.
- part: places ONE real special part whole at min corner (x,y,z). part = its name below; style = the direction it faces: S (front, default), N, E or W; color = main colour; color2 = second colour where noted. It replaces wall cells where it sits, so put windows and doors straight into walls, no cut needed. It must rest on something (a wall course or the ground) and anything above it rests on its top.
${parts}
- relief: one flat shape in a picture that lies on the table, drawn as an outline seen from above. points = [x1, z1, x2, z2, ...] in studs, in order around the shape, not closed (or points [] with centre x, z and radius r for a disc; hollow = true with w = band width, at least 3, makes a ring, which must lie on a backing shape). Only for designs that are flat pictures; never on buildings, vehicles or figures. y = first plate layer (0 = lowest), h = how many plate layers. style "mirror" also draws the shape flipped across the vertical line x = x2. The top of the picture is north (small z). Real wedge and round-corner plates are fitted along the edges.
- base: display base under the whole model; w = margin in studs (0-4).

TWO-COLOUR AND TEXTURE OPTIONS (box, wall, cylinder, roof, dome)
- color2 mixes a second colour into about a third of that op's cells: shingled roofs (Red + Dark Red), weathered stone (Light Bluish Gray + Dark Bluish Gray), brick (Dark Red + Red), foliage (Green + Bright Green).
- style "masonry" (box, wall, cylinder) builds visible 1x2 bricks as masonry-profile bricks: chimneys, stone bases, garden walls.

EMBLEMS, LOGOS, CRESTS, SIGNS, FLAT PICTURES (plan.kind "emblem", plan.view "top")
- Build them only from relief ops, plus small parts on top (round_tile, round_tile_2x2, tile_1x2, cheese). No boxes, no base op.
- Size 28 to 44 studs across. Thinner than 2 studs disappears, so scale up until the finest line is 2 studs wide.
- Layers: a backing shape first (y 0, h 2: a shield, disc or the subject's own outline 2 studs bigger all round). Then the main figure at y 2 in a colour that contrasts strongly with the backing. Then inner drawing at y 3 (feathers, folds, face planes), then marks at y 4 (eye, beak edge, highlights). Every shape must lie over a shape one layer below.
- Contrast carries the picture: neighbouring shapes differ in colour, or leave a gap at least 1 stud wide that shows the layer below. Separate feathers, fingers and folds by such gaps.
- Draw like a logo designer: 12 to 40 shapes, long confident straight edges at slopes of 1:1, 1:2, 1:3 and 1:4 (real wedge plates follow those exactly), corners on whole studs, tapering points, a clear centre line. Use style "mirror" for symmetrical figures so both halves match.
- A bird of prey, for example: wings as 4-7 separate long tapering feathers each, stepped in length, rising or sweeping from the shoulder; a broad chest that narrows down; a small head turned in profile with a flat brow and a hooked beak that overhangs; a fanned tail in 3-5 blades; talons if the pose shows them. Not a cross, not a plane, not a block with two arms.
- Fictional houses, teams and clubs: capture what everyone knows the emblem by (its animal or object, pose, frame, mood and the asked colours) in an original drawing at full detail. Do not trace one particular official artwork, and say in summary that it is an original crest inspired by the subject. A real company's registered logo: do not copy it; make a sign about what the company or product is, and say so.

SPEND PIECES WHERE THEY SHOW (how official sets are designed)
- Ground is one thin layer: the base op, plus at most one plate-height layer of accents on it (a path, a few tiles, flowers, a fence). Never stack grass, lawn or terrain boxes, and never fill a hill solid: a raised area is a hollow shell or a few steps.
- At least 80% of the pieces go into the subject and its visible details (windows, doors, trims, roof texture, furniture, characters, little stories). Interiors no one can see stay hollow.
- A bigger price must buy visible detail, not bulk: if the count is high, the extra pieces should be in things the buyer looks at.

SHOWING WHAT MATTERS
- Display windows: place each identifying face immediately behind a clear pane and turn it toward the opening camera; line frame joints up with the gaps between subjects, never across a face. Fit the sill and lintel last. Keep enough body visible around each face to show its requested silhouette (tall, wide, sideways).
- Composition first: lay out the focal subject and its opening together before sizing the shell. Put each identifying mark (eyes, ears, tail, goods, lenses) inside a clear sightline from the opening camera, which looks from the south-east and above. Leave visible space around ears, tails and merchandise. Lower a sill, planter, rail or counter when it crosses the subject. Glass (window parts) is see-through; frames and bricks are not.
- Build the focal object at the smallest scale where its pose and outline are distinct, then size its enclosure around it. Show the projection of an awning, the lip and foot of a vessel, the gap around a handle. For display cases use window_small (clear glass) and keep the object right behind the glass, filling it.
- Construction pass: build each focal silhouette and its identifying mark first, then place sills, frame edges, glazing courses and seams outside those marks as seen from the opening view, so no course line or frame bar crosses a rim, dial or face. When two objects contrast (round vs square, tall vs wide), both outlines must still read after the enclosure is added; prefer one wide clear opening over many small framed panes in front of them.
- Poses: block out the subject in profile before adding facial marks or accessories. For a resting pose show where the body tapers, where its weight rests, and which single limb crosses the supporting object, with a visible gap around that limb.
- Outlines: give each defining gesture or taper a visible outline. Leave daylight beside a raised or waving hand (no frame, divider or sill in front of it), narrow a tail in both width and height toward its tip, and use the thinnest supported piece (a plate or tile) for overhead trim so it never outshines the subject. Spend spare pieces on the focal feature first.
- Posed animals: decide which way the face looks and turn it to the opening view, with both eyes readable. A tapered tail or limb needs an exposed outline that visibly steps down in width and height; colour bands alone do not read as a taper. A hanging paw needs daylight beside it, clear of the trunk or branch behind it in the opening view.
- Faces: give every mark a supporting surface. A closed eyelid is a tile_1x2 lying flat on a brow ledge (a stud-height step in front of the face), long edge across the face, not a block sticking out. A nose facing the viewer is side_eye in black (a round tile on a side-stud brick). Keep eyes, nose and mouth inside the head outline, close together, with the eyes level.
- Every op of one object carries the same instance ID in its label ("pair 1 left rim", "pair 1 bridge", "pair 2 lens"), so the checker knows which parts belong together.
- Thin horizontal marks (closed eyelids, mouths, stripes, shelf edges): tile_1x2, a smooth plate-height tile with its long edge facing the viewer. A folded ear is a lower, outward shape (slope facing out), not just a colour change.
- Eyes and lenses on a vertical face: side_eye (a round tile on a side stud, facing S or E). Eyes on top surfaces: round_tile.
- Shape with slopes, not tall blocks: slope_1x2 / slope_2x2 make tapered ears, snouts, beaks and sign ends; round_tile makes eyes; round_plate makes noses and buttons.
- When something must be seen through an opening (a character, merchandise, a counter), size the opening around it: keep eyes and goods above the sill and below the lintel, or use an open counter. Use window_small (clear glass) for shop windows; use window_large (lattice) only where the diamond pattern is a defining feature (Tudor, cottage).
- Characters and animals: build them big enough to read (a head at least 2x2 with ears, eyes from round_tile, a snout or nose) and place them where the front view sees them.
- Roofs: one main roof colour by default; use color2 only for a deliberate shingle mix the subject calls for. Keep the roof in proportion to the walls: a low roof (small h) for shops and kiosks.
- Vehicles: use wheel_pair for every axle (real wheels and tyres), with the body on the holder's middle columns and wheel arches left empty above the wheels.

REAL PARTS ONLY
- Everything becomes real catalogue parts: bricks up to 1x4 (small parts) or larger when the customer wants the fewest pieces, plates, 45° slopes, tiles, round bricks and the special parts above. Never describe parts that are not in this list. If the subject needs a mechanism (hinges, wheels that turn, opening doors), design the look and say in summary that the mechanism is not modelled.

COLOURS (use these names exactly): ${colors}.

RULES
- Everything must connect down to the ground through other cells. Nothing may float. Overhangs are fine if they rest on cells below or beside them.
- Walls are hollow shells (1 stud thick); fill solid only for small or structural parts.
- Doors and windows are real parts, never painted rectangles. Give a building at least one door and several windows; frame them with trim, shutters (1-stud paint either side) or sills (a 1-stud ledge below).
- Use partSize "small" unless the customer asks for chunky bricks or the fewest pieces.
- Edits: when a current design is supplied, return the complete updated script and plan, changing only what was asked and keeping the earlier design decisions.
- Infer mode: "only my bricks / what I own" = owned; "my bricks plus missing pieces" = hybrid; otherwise market. "no more than $X in additional pieces" = budgetScope additional.
- Do not reproduce trademarked characters, registered company logos or licensed vehicles. Design your own original version with the character and detail the subject is known for (for crests and emblems follow EMBLEMS above), and say so in summary.
- If the request is not a physical object you can build, or is too vague, set reply to one short question and ops to [].
- Label every op with what it is ("front bay window", "shingled main roof", "chimney stack").`;
}

function stockSummary(stock: Stock | null): string {
  if (!stock || !stock.size) return '';
  const byColor = new Map<string, number>();
  const byPart = new Map<string, number>();
  let total = 0;
  for (const [k, q] of stock) {
    if (q <= 0) continue;
    const [part, color] = k.split('|');
    total += q;
    byColor.set(colorName(Number(color)), (byColor.get(colorName(Number(color))) ?? 0) + q);
    byPart.set(partName(part), (byPart.get(partName(part)) ?? 0) + q);
  }
  const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ');
  return `The customer owns ${total} pieces. By colour: ${top(byColor, 12)}. By part: ${top(byPart, 14)}.`;
}

export function buildDesignerMessage(text: string, current: DesignIntent | null, stock: Stock | null, feedback?: string): string {
  const parts = [`Customer request: ${text.slice(0, 2000)}`];
  if (current) {
    parts.push(`Current design (edit this): ${JSON.stringify({
      title: current.title, mode: current.mode, budget: current.budget ?? 0, budgetScope: current.budgetScope ?? 'total',
      targetPieces: current.targetPieces ?? 0, maxPieces: current.maxPieces ?? 0, partSize: current.partSize ?? 'small', smoothTops: !!current.smoothTops, plan: current.script.plan ?? null, ops: current.script.ops,
    })}`);
  }
  const inv = stockSummary(stock);
  if (inv) parts.push(inv);
  if (feedback) parts.push(`ENGINE FEEDBACK ON YOUR LAST SCRIPT (fix these and return the full corrected script):\n${feedback}`);
  return parts.join('\n\n');
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const n0 = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

/** Turn the model's (untrusted) JSON into a DesignIntent, or a question for the customer. */
export function responseToIntent(raw: unknown, current: DesignIntent | null): { intent: DesignIntent | null; reply: string; summary: string } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<DesignResponse>;
  const ops = (Array.isArray(r.ops) ? r.ops : []).slice(0, LIMITS.ops).map((o) => {
    const op = (o && typeof o === 'object' ? o : {}) as Partial<BuildOp>;
    return {
      op: str(op.op, 12) as BuildOp['op'], x: n0(op.x), y: n0(op.y), z: n0(op.z), w: n0(op.w), h: n0(op.h), d: n0(op.d),
      x2: n0(op.x2), z2: n0(op.z2), r: n0(op.r), color: str(op.color, 40), color2: str(op.color2, 40), part: str(op.part, 24), style: str(op.style, 12), ...(op.op === 'relief' ? { points: (Array.isArray(op.points) ? op.points : []).slice(0, 160).map(n0) } : {}), hollow: !!op.hollow, label: str(op.label, 40),
    };
  });
  const reply = str(r.reply, 600).trim();
  if (!ops.length) return { intent: null, reply: reply || 'I could not design that. Could you describe it differently?', summary: '' };
  const mode: InventoryMode = r.mode === 'owned' || r.mode === 'hybrid' ? r.mode : 'market';
  const budget = n0(r.budget) > 0 ? Math.round(n0(r.budget) * 100) / 100 : undefined;
  const pl = (r.plan && typeof r.plan === 'object' ? r.plan : {}) as Partial<DesignPlan>;
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 8).map((x) => str(x, 160)).filter(Boolean) : []);
  const plan: DesignPlan = { readAs: str(pl.readAs, 200), kind: str(pl.kind, 20), known: str(pl.known, 500), landmarks: list(pl.landmarks), definingFeatures: list(pl.definingFeatures), mustSee: list(pl.mustSee).slice(0, 3), view: viewOf(pl.view), scale: str(pl.scale, 200), silhouette: str(pl.silhouette, 300), palette: list(pl.palette), focalPoint: str(pl.focalPoint, 200), passes: list(pl.passes) };
  const script: BuildScript = { title: str(r.title, 80) || current?.title || 'Untitled design', summary: str(r.summary, 400), ops, plan };
  return {
    reply,
    summary: script.summary,
    intent: {
      title: script.title, script, mode, budget,
      budgetScope: r.budgetScope === 'additional' ? 'additional' : 'total',
      targetPieces: n0(r.targetPieces) > 0 ? Math.min(5000, Math.round(n0(r.targetPieces))) : undefined,
      maxPieces: n0(r.maxPieces) > 0 ? Math.min(5000, Math.round(n0(r.maxPieces))) : undefined,
      partSize: r.partSize === 'mixed' ? 'mixed' : 'small',
      smoothTops: !!r.smoothTops,
      allowColorSubstitution: current?.allowColorSubstitution ?? true,
      notes: [],
    },
  };
}

export interface Problem { text: string; weight: number }

/**
 * What the engine found wrong with a built design, phrased for the designer, with a severity weight.
 * Structure problems weigh most. Piece count is only a problem when the customer gave a number and the result is
 * far outside it: design quality comes before size, so there is no "make it bigger" push.
 */
export function critiqueDetailed(r: DesignResult): Problem[] {
  const out: Problem[] = [];
  const n = r.pieces;
  if (r.script.floatingRemoved) out.push({ weight: 3, text: `${r.script.floatingRemoved} cells floated with no support and were deleted: ${r.script.floatingNear.join(', ')}. Connect them to the structure below.` });
  if (r.script.loosePartsRemoved?.length) out.push({ weight: 2, text: `These parts could not attach and were removed: ${r.script.loosePartsRemoved.join('; ')}. Each must sit on top of a brick or plate below it, overlapping by at least one stud. Parts only connect top-to-bottom: resting beside a wall, on a flower, on a round tile or on a fence does not hold.` });
  if (r.validation.floatingCount) {
    const fl = new Set(r.validation.issues.find((i) => i.code === 'floating')?.uids ?? []);
    const where = [...new Set(r.placements.filter((p) => fl.has(p.uid)).map((p) => `"${p.feature}" near x${p.x} y${p.y} z${p.z}`))].slice(0, 5);
    out.push({ weight: 3, text: `${r.validation.floatingCount} parts are not connected by studs to the main model: ${where.join('; ')}. Overlap them onto a brick below by at least one stud.` });
  }
  if (r.validation.componentCount > 1) {
    // say where each piece of the split is, so the revision can bridge them
    const parts = components(connectionGraph(r.placements)).sort((a, b) => b.length - a.length).slice(0, 4).map((ids) => {
      const ps = r.placements.filter((p) => ids.includes(p.uid));
      const per = new Map<string, number>(); for (const p of ps) per.set(p.feature, (per.get(p.feature) ?? 0) + 1);
      const main = [...per.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '?';
      const lo = (k: 'x' | 'y' | 'z') => Math.min(...ps.map((p) => p[k]));
      return `"${main}" (${ps.length} parts, from x${lo('x')} y${lo('y')} z${lo('z')})`;
    });
    out.push({ weight: 2, text: `The model is ${r.validation.componentCount} separate assemblies that only stand side by side: ${parts.join('; ')}. Join them: overlap a brick or plate across both by at least one stud, ${isFlatPicture(r.intent.script) ? 'or lay them over one backing shape (y 0, h 2) that reaches under all of them.' : 'or put them on one base op.'}` });
  }
  if (r.validation.stabilityEstimate === 'poor') {
    // say what makes it unstable, so the fix targets the cause
    const com = r.validation.issues.find((i) => i.code === 'stability');
    const weakIds = new Set(r.validation.issues.find((i) => i.code === 'weak-connection')?.uids ?? []);
    const weakFeat = [...new Set(r.placements.filter((p) => weakIds.has(p.uid)).map((p) => `"${p.feature}"`))].slice(0, 4);
    const causes: string[] = [];
    if (com) causes.push(`${com.message.replace(' (estimate)', '')}: widen the footprint under the heavy part or move weight back over the base`);
    if (weakIds.size) causes.push(`${weakIds.size} parts hang on a single stud (${weakFeat.join(', ')}): overlap them by two studs or more`);
    out.push({ weight: 2, text: `Estimated stability is poor. ${causes.join('. ') || 'Strengthen the joints and widen the base'}.` });
  }
  for (const i of r.script.issues.slice(0, 6)) out.push({ weight: 1, text: `Op ${i.op + 1} (${i.label}): ${i.message}.` });
  const t = r.intent.targetPieces;
  if (t && (n < t * 0.75 || n > t * 1.25)) out.push({ weight: 1, text: `The customer asked for about ${t} pieces; this produced ${n}. ${n < t ? 'Add meaningful detail (not bulk)' : 'Consolidate hidden courses and repeated area first (keep the labelled focal features)'} to get closer.` });
  if (r.intent.maxPieces && n > r.intent.maxPieces) {
    const per = new Map<string, number>();
    for (const p of r.placements) per.set(p.feature, (per.get(p.feature) ?? 0) + 1);
    const top = [...per.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, c]) => `"${f}" ${c}`).join(', ');
    const extras = n - r.placements.length;
    out.push({ weight: 2, text: `The customer set a hard limit of ${r.intent.maxPieces} pieces; this produced ${n}, so remove at least ${n - r.intent.maxPieces}. Largest piece groups: ${top}${extras > 0 ? `; plus ${extras} pieces that come with windows, wheels or studs (panes, tyres, discs)` : ''}. Cut or shorten those that are not must-see first (shorter walls, fewer glazing courses, one sill instead of rests), and keep the must-see features.` });
  }
  for (const f of hiddenMustSee(r)) out.push({ weight: 1, text: f });
  const ground = isFlatPicture(r.intent.script) ? null : groundReport(r); // a "field" in a crest is not grass
  if (ground) out.push({ weight: 1, text: ground });
  if (r.intent.budget !== undefined && r.status === 'infeasible' && r.intent.mode !== 'owned') {
    const price = r.intent.mode === 'market' && r.intent.budgetScope !== 'additional' ? r.quotes.kit.price : r.quotes.missing.price;
    if (price > r.intent.budget) out.push({ weight: 2, text: `Price is $${price.toFixed(2)}, over the $${r.intent.budget} budget. Make it smaller, keeping the defining details.` });
  }
  const details = r.placements.filter((p) => PART_BY_ID[p.part]?.kind === 'detail').length;
  const roofs = r.intent.script.ops.some((o) => o.op === 'roof');
  if (roofs && !r.placements.some((p) => PART_BY_ID[p.part]?.look === 'door' || PART_BY_ID[p.part]?.look?.includes('window')))
    out.push({ weight: 1, text: 'This building has no real door or windows. Add door and window parts into the walls.' });
  else if (n > 60 && details === 0) out.push({ weight: 1, text: 'No special detail parts were used. Add a few (windows, door, flowers, round tiles, a figure) where they suit the subject.' });
  const relief = isFlatPicture(r.intent.script);
  if (!relief && r.dims.h <= 2 && n > 20) out.push({ weight: 1, text: 'The model is almost flat. Give it height and depth.' });
  // colours the supplier has no plain pieces in were replaced; the designer should choose, not the engine
  if (r.intent.mode === 'market') for (const s of r.substitutions.filter((x) => x.count >= 8 && !COLOR_BY_ID[x.from].trans)) out.push({ weight: 1, text: `${colorName(s.from)} is not sold in the plain pieces you used it for, so ${s.count} studs were built in ${colorName(s.to)}. Keep ${colorName(s.from)} for small special parts, or choose another colour for the large areas.` });
  const gaps = gapText(r.sourcing);
  if (gaps) out.push({ weight: 2, text: gaps });
  for (const text of qualityReport(r)) out.push({ weight: 1, text });
  return out;
}

/**
 * Must-see features that the opening view cannot see, as revision instructions. Each instance is a separately
 * labelled group of placements ("fish 1", "fish 2"); "two fish" needs two such groups, each visible on its own.
 * Visibility is measured by projecting every part's camera-facing faces into the opening view (the viewer's default
 * camera, south-east and above) with a depth buffer: an instance passes when at least 35% of its projected area,
 * and more than half a stud face, is in front. Window parts and transparent bricks do not block the view.
 */
/** Projected area (in sample pixels) of each placement drawn alone, and of what stays in front in the full view. */
export function visibility(placements: Placement[], view: ViewName = 'three-quarter'): { solo: Map<string, number>; shown: Map<string, number>; pixels: Map<string, Set<string>>; owner: Map<string, string> } {
  const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const V = norm(VIEW_DIRS[view]); // towards the opening camera (the same one Viewer3D opens on)
  const R = norm([V[2], 0, -V[0]]); // up x V
  const U = [V[1] * R[2] - V[2] * R[1], V[2] * R[0] - V[0] * R[2], V[0] * R[1] - V[1] * R[0]];
  const PX = 0.2, H = 1.2;
  const depth = new Map<string, number>(), owner = new Map<string, string>(), solo = new Map<string, number>();
  const at = layerOffsets(placements);
  const pixels = new Map<string, Set<string>>();
  for (const p of placements) {
    const def = PART_BY_ID[p.part];
    if (COLOR_BY_ID[p.color]?.trans) continue;
    // windows: the frame blocks, the glass does not (a lattice blocks about half of its pane)
    const glazed = def?.look === 'window' || def?.look === 'lattice-window';
    const lattice = def?.look === 'lattice-window';
    const mine = new Set<string>();
    const x0 = p.x, x1 = p.x + p.w, y0 = at(p.y) * H, y1 = (at(p.y) + partHeight(p)) * H, z0 = p.z, z1 = p.z + p.d;
    const splat = (x: number, y: number, z: number) => {
      if (glazed) {
        const lat = p.facing === 'E' || p.facing === 'W' ? z - z0 : x - x0, span = p.facing === 'E' || p.facing === 'W' ? z1 - z0 : x1 - x0;
        const inPane = lat > 0.15 && lat < span - 0.15 && y > y0 + 0.2 && y < y1 - 0.15; // real frames are ~2 mm
        if (inPane && (!lattice || (Math.round(lat / PX) + Math.round(y / PX)) % 2 === 0)) return;
      }
      const k = `${Math.round((x * R[0] + y * R[1] + z * R[2]) / PX)},${Math.round((x * U[0] + y * U[1] + z * U[2]) / PX)}`;
      const dd = x * V[0] + y * V[1] + z * V[2];
      mine.add(k);
      if ((depth.get(k) ?? -Infinity) < dd) { depth.set(k, dd); owner.set(k, p.uid); }
    };
    const n = (a: number, b: number) => Math.max(2, Math.ceil((b - a) / (PX * 0.7)));
    for (let i = 0; i <= n(x0, x1); i++) for (let j = 0; j <= n(z0, z1); j++) splat(x0 + ((x1 - x0) * i) / n(x0, x1), y1, z0 + ((z1 - z0) * j) / n(z0, z1)); // top
    for (let i = 0; i <= n(x0, x1); i++) for (let j = 0; j <= n(y0, y1); j++) splat(x0 + ((x1 - x0) * i) / n(x0, x1), y0 + ((y1 - y0) * j) / n(y0, y1), z1); // south face
    for (let i = 0; i <= n(z0, z1); i++) for (let j = 0; j <= n(y0, y1); j++) splat(x1, y0 + ((y1 - y0) * j) / n(y0, y1), z0 + ((z1 - z0) * i) / n(z0, z1)); // east face
    solo.set(p.uid, mine.size);
    pixels.set(p.uid, mine);
  }
  const shown = new Map<string, number>();
  for (const uid of owner.values()) shown.set(uid, (shown.get(uid) ?? 0) + 1);
  return { solo, shown, pixels, owner };
}

/** Words that count a unit of something else ("two pairs of spectacles"). */
const UNIT_WORDS = new Set(['pair', 'set', 'stack', 'row']);
const instanceOf = (label: string, unit: string) => new RegExp(`\\b${unit}e?s? \\d+\\b`).test(label.toLowerCase());
const NUMBER_WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
export function hiddenMustSee(r: DesignResult): string[] { return mustSeeReport(r).messages; }

/** Best visibility (percent) of each must-see item's best-shown instance, then the minimum across items (100 if none). */
export function mustSeeVisibility(r: DesignResult): number { return mustSeeReport(r).minPct; }

function mustSeeReport(r: DesignResult): { messages: string[]; minPct: number } {
  const want = r.intent.script.plan?.mustSee ?? [];
  if (!want.length) return { messages: [], minPct: 100 };
  const view = viewOf(r.intent.script.plan?.view);
  const vis = visibility(r.placements, view);
  const seen = (group: Placement[]) => {
    let solo = 0, shown = 0;
    for (const p of group) { solo += vis.solo.get(p.uid) ?? 0; shown += vis.shown.get(p.uid) ?? 0; }
    // what stands in front of it: the labels owning its covered pixels, most first
    const mine = new Set(group.map((p) => p.uid)), feat = new Map(r.placements.map((p) => [p.uid, p.feature]));
    const block = new Map<string, number>();
    for (const p of group) for (const k of vis.pixels.get(p.uid) ?? []) { const o = vis.owner.get(k); if (o && !mine.has(o)) { const f = feat.get(o) ?? '?'; block.set(f, (block.get(f) ?? 0) + 1); } }
    const blockers = [...block.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f]) => f);
    return { ok: solo === 0 || (shown >= 12 && shown / solo >= 0.35), pct: solo ? Math.round((100 * shown) / solo) : 100, blockers };
  };
  const out: string[] = [];
  let minPct = 100;
  for (const f of want) {
    const lower = f.toLowerCase();
    // a number before a word is a count ("2 fish", "two fish"); a number after a word is an ID ("camera 1"), required in the label
    const all = lower.split(/[^a-z0-9]+/).filter(Boolean);
    const isId = (i: number) => /^\d+$/.test(all[i]) && i > 0 && !/^\d+$/.test(all[i - 1]);
    const words = all.filter((w, i) => (w.length > 2 && !(w in NUMBER_WORDS) && !/^\d+$/.test(w)) || isId(i));
    const count = Math.max(1, ...all.map((w, i) => NUMBER_WORDS[w] ?? (!isId(i) && Number(w) > 1 && Number(w) < 10 ? Number(w) : 1)));
    // whole-word match: the feature's noun (its last word) must be in the label; labels with every word win
    const stem = (w: string) => w.replace(/(es|s)$/, '');
    // "shared sill for two pairs of spectacles" is a sill, not a pair: only the words before for/between/behind name the part
    const head = (label: string) => label.toLowerCase().split(/\b(?:for|between|behind|under|holding)\b/)[0];
    const toks = (label: string) => new Set(head(label).split(/[^a-z0-9]+/).filter(Boolean).map(stem));
    const noun = stem([...words].reverse().find((w) => !/^\d+$/.test(w)) ?? '');
    // "two pairs of spectacles": a label may name the unit ("pair 1 left rim") instead of the noun
    const units = words.map(stem).filter((w) => UNIT_WORDS.has(w));
    const named = (p: Placement) => { const t = toks(p.feature); return t.has(noun) || units.some((u) => t.has(u) && instanceOf(p.feature, u)); };
    const cands = r.placements.filter(named);
    const full = cands.filter((p) => words.every((w) => toks(p.feature).has(stem(w))));
    // one object is often several ops ("pair 1 left rim", "pair 1 bridge"): group by its instance ID when it has one
    const keyOf = (label: string) => { const m = head(label).match(/\b([a-z]+) (\d+)\b/); return m && (stem(m[1]) === noun || units.includes(stem(m[1])) || words.map(stem).includes(stem(m[1]))) ? `${stem(m[1])} ${m[2]}` : label; };
    const groups = new Map<string, Placement[]>();
    for (const p of full.length ? full : cands) { const k = keyOf(p.feature); const g = groups.get(k) ?? []; g.push(p); groups.set(k, g); }
    // an opening (cut op) has no parts of its own to look at; its contents carry their own must-see entries
    if (!groups.size && r.intent.script.ops.some((o) => o.op === 'cut' && toks(String(o.label ?? '').toLowerCase()).has(noun))) continue;
    if (groups.size < count) {
      minPct = 0;
      out.push(groups.size === 0
        ? `"${f}" is a must-see feature but no op label contains that word. Label the ops that build it.`
        : `"${f}" asks for ${count}, but only ${groups.size} separately labelled group(s) exist. Give every op of each one the same instance ID in its label (e.g. "${noun || 'item'} 1 left rim", "${noun || 'item'} 2 bridge").`);
      continue;
    }
    const rated = [...groups.entries()].map(([key, g]) => ({ name: new Set(g.map((p) => p.feature)).size === 1 ? g[0].feature : key, ...seen(g) }));
    const pcts = rated.map((h) => h.pct).sort((a, b) => b - a);
    minPct = Math.min(minPct, pcts[count - 1] ?? 0); // the count-th best shown instance
    const hidden = rated.filter((h) => !h.ok)
      .map((h) => `${h.name} (${h.pct}% visible${h.blockers.length ? `, blocked by ${h.blockers.map((b) => `"${b}"`).join(' and ')}` : ''})`);
    // one item: some visible part of it is enough; several: at least that many must be visible
    if (groups.size - hidden.length >= count) continue;
    if (hidden.length) out.push(`"${f}": ${hidden.join(', ')} cannot be seen well from the opening view (${VIEW_LABEL[view]}). Make it bigger or move it ${view === 'front' ? 'to the south face' : view === 'side' ? 'to the east face' : 'to the south or east side or the top'}, and open or lower what is in front of it. Window glass does not block the view; frames and bricks do.`);
  }
  return { messages: out, minPct };
}

// "ground storey" / "stone base course" are parts of a building, not terrain. The engine's own display base (feature "base", two thin plate layers) is not counted: only ground the designer added on top
const GROUND = /\b(grass|grassy|lawn|terrain|turf|yard|soil|dirt|field|meadow|landscape|landscaping|hill|hillside|mound|baseplate|garden bed|earth)\b|\bground\b(?! ?(floor|storey|story|level|corner|post|beam|window|door|room|wall|top))/;

/** Too many pieces in the ground (stacked lawn layers, solid hills) instead of the subject. */
export function groundReport(r: DesignResult): string | null {
  const n = r.placements.length;
  if (n < 40) return null;
  const g = r.placements.filter((p) => GROUND.test(p.feature.toLowerCase()));
  const layers = new Set(g.map((p) => p.y)).size;
  if (g.length <= Math.max(12, n * 0.2) && layers <= 2) return null;
  const pct = Math.round((100 * g.length) / n);
  const per = new Map<string, number>();
  for (const p of g) per.set(p.feature, (per.get(p.feature) ?? 0) + 1);
  const top = [...per.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f, c]) => `"${f}" ${c}`).join(', ');
  return `${g.length} of ${n} parts (${pct}%) are ground, stacked in ${layers} layer(s) (${top}). Ground adds little: keep one base layer and at most one plate layer of accents (path, tiles, flowers), make any raised ground hollow, and spend those pieces on visible detail in the subject.`;
}

/** Everything the designer gets back for a revision: its script, what is wrong, and what the result looks like. */
export function revisionNotes(r: DesignResult, problems: string[]): string {
  const map = letterMap(r);
  return `Your script:\n${JSON.stringify(r.intent.script.ops)}\n\nProblems:\n- ${problems.join('\n- ')}${map ? `\n\nWhat your build looks like now, one letter per stud. Compare it with "known" and "landmarks" in your plan, and redraw what does not read:\n${map}` : ''}`;
}

/** A problem without its numbers and names, to see whether two builds have the same kind. */
const kindOf = (t: string) => t.replace(/"[^"]*"|[\d.]+/g, '').replace(/[\s,;]+/g, ' ').slice(0, 60);
/** For a change: only what the change made worse. Asking for a red door is not a request for a redesign. */
export function critiqueChange(r: DesignResult, before: DesignResult): string[] {
  const had = new Set(critiqueDetailed(before).map((p) => kindOf(p.text)));
  return critiqueDetailed(r).filter((p) => p.weight >= 2 || !had.has(kindOf(p.text))).map((p) => p.text);
}

export function critique(r: DesignResult): string[] { return critiqueDetailed(r).map((p) => p.text); }

/** Severity score of a result's problems (lower is better). */
export const problemScore = (r: DesignResult) => critiqueDetailed(r).reduce((a, p) => a + p.weight, 0);

/**
 * Should a revision replace the first result? Only when it checks out strictly better, or equally well while
 * adding detail parts (a tie in problems alone is not progress).
 */
export function preferRevision(first: DesignResult, revised: DesignResult): boolean {
  // hard problems first (floating parts, disconnected assemblies, hard piece limits, budget)
  // a single connected model beats any split one, whatever else improved
  const joined = (r: DesignResult) => r.validation.componentCount <= 1 && !r.validation.floatingCount;
  if (joined(revised) !== joined(first)) return joined(revised);
  const hard = (r: DesignResult) => critiqueDetailed(r).filter((p) => p.weight >= 2).reduce((a, p) => a + p.weight, 0);
  if (hard(revised) !== hard(first)) return hard(revised) < hard(first);
  // then how well the customer's must-see features read in the opening view
  const va = mustSeeVisibility(first), vb = mustSeeVisibility(revised);
  if (Math.abs(vb - va) >= 5) return vb > va;
  const a = problemScore(first), b = problemScore(revised);
  if (b !== a) return b < a;
  const det = (r: DesignResult) => r.placements.filter((p) => PART_BY_ID[p.part]?.kind === 'detail').length;
  return det(revised) > det(first);
}
