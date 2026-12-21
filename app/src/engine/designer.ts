import type { BuildOp, BuildScript, DesignIntent, InventoryMode } from './types';
import { COLORS, colorName, partName } from './catalog';
import { LIMITS } from './script';
import type { DesignResult } from './generate';
import type { Stock } from './decompose';

/**
 * The AI designer contract. A language model (ChatGPT via Codex, OpenAI, Claude or a local model) writes a
 * BuildScript of shape operations. The engine builds it into real parts, checks it and, when something is off
 * (floating parts, piece count far from the request, over budget), sends a critique back for one revision.
 * Nothing here pretends to be a model: this file only defines the prompt, the answer format and the checks.
 */

const OP_FIELDS = ['op', 'x', 'y', 'z', 'w', 'h', 'd', 'x2', 'z2', 'r', 'color', 'style', 'hollow', 'label'] as const;

const OP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [...OP_FIELDS],
  properties: {
    op: { type: 'string', enum: ['box', 'wall', 'cylinder', 'roof', 'dome', 'cut', 'paint', 'base'] },
    x: { type: 'integer' }, y: { type: 'integer' }, z: { type: 'integer' },
    w: { type: 'integer' }, h: { type: 'integer' }, d: { type: 'integer' },
    x2: { type: 'integer' }, z2: { type: 'integer' },
    r: { type: 'number' },
    color: { type: 'string' },
    style: { type: 'string' },
    hollow: { type: 'boolean' },
    label: { type: 'string' },
  },
};

export const DESIGN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'title', 'summary', 'mode', 'budget', 'budgetScope', 'targetPieces', 'partSize', 'smoothTops', 'ops'],
  properties: {
    reply: { type: 'string', description: 'Empty when you produced a design. A short question when the request is unclear or not buildable (then ops is empty).' },
    title: { type: 'string' },
    summary: { type: 'string', description: 'One or two sentences on the design and its main features.' },
    mode: { type: 'string', enum: ['market', 'owned', 'hybrid'] },
    budget: { type: 'number', description: 'USD limit the customer stated; 0 when none.' },
    budgetScope: { type: 'string', enum: ['total', 'additional'] },
    targetPieces: { type: 'integer', description: 'Piece count the customer asked for; 0 when none.' },
    partSize: { type: 'string', enum: ['small', 'mixed'] },
    smoothTops: { type: 'boolean' },
    ops: { type: 'array', items: OP_SCHEMA },
  },
} as const;

export interface DesignResponse {
  reply: string; title: string; summary: string; mode: InventoryMode; budget: number; budgetScope: 'total' | 'additional';
  targetPieces: number; partSize: 'small' | 'mixed'; smoothTops: boolean; ops: BuildOp[];
}

export function buildDesignerPrompt(): string {
  const colors = COLORS.map((c) => c.name).join(', ');
  return `You are the designer for Kitwright, a tool that turns a customer's description into a buildable model made of real interlocking toy bricks (LEGO®-compatible sizes). You write a build script; a deterministic engine converts it into real parts (bricks, plates, 45° slopes, tiles), checks every connection, prices it and writes instructions.

GRID
- x = studs east, z = studs south, y = brick layers up. 1 stud = 8 mm. 1 layer = 1 brick height = 9.6 mm.
- A layer of all-"base" cells becomes thin plates automatically.
- Scale reference: a minifigure is 4 layers tall and 2 studs wide. Minifig-scale doors are 2 wide x 4 tall; a storey is 6-7 layers.
- Footprint up to ${LIMITS.span}x${LIMITS.span} studs, height up to ${LIMITS.height} layers.

OPERATIONS (applied in order; later ops overwrite earlier cells). Every op has every field; unused fields are 0, "" or false.
- box: solid cuboid at min corner (x,y,z), size w (x) by h (layers) by d (z). hollow=true makes 1-stud walls with solid top and bottom layers (floors/ceilings).
- wall: 1-stud-thick straight wall from (x,z) to (x2,z2), starting at layer y, h layers tall. Use for outlines, beams, fences, timber framing.
- cylinder: vertical cylinder centred at (x,z), radius r studs, from layer y, h layers tall. hollow=true keeps a 1-stud ring (towers).
- roof: sloped roof over the rectangle (x,z,w,d) starting at layer y. style gable_x (ridge runs along x), gable_z (ridge along z), hip, or flat. h = max layers (0 = until it closes). Roof cells become 45° slope bricks. hollow=true keeps only the roof shell (far fewer pieces; recommended).
- dome: half-ellipsoid centred at (x,z) from layer y, radius r, h layers tall.
- cut: removes cells in a box (windows, doors, arches, gaps). Colour ignored.
- paint: recolours the existing cells inside a box region (window glass, timber beams, trim, door panels). It never creates cells.
- base: adds a display base under the whole model. w = margin in studs (0-4). Coordinates ignored.

COLOURS (use these names exactly): ${colors}.

DESIGN RULES
- Be creative and specific. Express the style's signature details: for Tudor, dark timber beams painted over cream/white walls in vertical and diagonal patterns, a jettied upper storey (overhanging by 1 stud), steep gable roofs, tall brick chimneys, small lattice windows; for castles, crenellations, arrow slits, round towers, gatehouses. Add life: doors, window frames, steps, chimneys, planters, fences, paths, trees, lamps.
- Everything must connect down to the ground through other cells. Nothing may float. Overhangs are fine if they rest on cells below or beside them.
- Walls should usually be hollow shells (1 stud thick) so piece counts stay sensible; fill solid only for small or structural parts.
- Size the model to the requested piece count. With small parts (bricks up to 4 studs long), expect roughly 1 piece per 2.5 filled cells. A 1x1-stud column of 12 layers is about 4-12 pieces. If no count is given, aim for 250-600 pieces for a building and 80-250 for a small object.
- Use partSize "small" (realistic, detailed) unless the customer asks for chunky/big bricks or the fewest pieces.
- Edits: when a current design is supplied, return the complete updated script, changing only what was asked and keeping everything else.
- Infer mode: "only my bricks / what I own" = owned; "my bricks plus missing pieces / additional pieces" = hybrid; otherwise market. Budget wording "no more than $X in additional pieces" = budgetScope additional.
- Do not reproduce trademarked characters, logos or licensed vehicles. Design a generic original version and say so in summary.
- If the request is not a physical object you can build, or is too vague to start, set reply to one short question and ops to [].
- Label every op with what it is ("north wall", "jettied upper floor", "chimney stack", "diagonal beam").`;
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
      targetPieces: current.targetPieces ?? 0, partSize: current.partSize ?? 'small', smoothTops: !!current.smoothTops, ops: current.script.ops,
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
      x2: n0(op.x2), z2: n0(op.z2), r: n0(op.r), color: str(op.color, 40), style: str(op.style, 12), hollow: !!op.hollow, label: str(op.label, 40),
    };
  });
  const reply = str(r.reply, 600).trim();
  if (!ops.length) return { intent: null, reply: reply || 'I could not design that. Could you describe it differently?', summary: '' };
  const mode: InventoryMode = r.mode === 'owned' || r.mode === 'hybrid' ? r.mode : 'market';
  const budget = n0(r.budget) > 0 ? Math.round(n0(r.budget) * 100) / 100 : undefined;
  const script: BuildScript = { title: str(r.title, 80) || current?.title || 'Untitled design', summary: str(r.summary, 400), ops };
  return {
    reply,
    summary: script.summary,
    intent: {
      title: script.title, script, mode, budget,
      budgetScope: r.budgetScope === 'additional' ? 'additional' : 'total',
      targetPieces: n0(r.targetPieces) > 0 ? Math.min(5000, Math.round(n0(r.targetPieces))) : undefined,
      partSize: r.partSize === 'mixed' ? 'mixed' : 'small',
      smoothTops: !!r.smoothTops,
      allowColorSubstitution: current?.allowColorSubstitution ?? true,
      notes: [],
    },
  };
}

/** What the engine found wrong with a built design, phrased for the designer. Empty = good enough. */
export function critique(r: DesignResult): string[] {
  const out: string[] = [];
  const n = r.placements.length;
  if (r.script.floatingRemoved) out.push(`${r.script.floatingRemoved} cells floated with no support and were deleted: ${r.script.floatingNear.join(', ')}. Connect them to the structure below.`);
  if (r.validation.floatingCount) out.push(`${r.validation.floatingCount} parts are not connected by studs to the main model. Add overlapping layers so every part interlocks.`);
  if (r.validation.componentCount > 1) out.push(`The model is ${r.validation.componentCount} separate assemblies that only stand side by side. Add a base op, or overlap and interlock the parts so it lifts as one build.`);
  for (const i of r.script.issues.slice(0, 6)) out.push(`Op ${i.op + 1} (${i.label}): ${i.message}.`);
  const t = r.intent.targetPieces;
  if (t && (n < t * 0.75 || n > t * 1.25)) out.push(`The customer asked for about ${t} pieces; this script produced ${n}. ${n < t ? 'Make it larger or more detailed' : 'Make it smaller or simplify'} to land within 15% of ${t}.`);
  if (!t && n < 40) out.push(`Only ${n} pieces: too small to look like the request. Make it larger and more detailed.`);
  if (r.intent.budget !== undefined && r.status === 'infeasible' && r.intent.mode !== 'owned') {
    const price = r.intent.mode === 'market' && r.intent.budgetScope !== 'additional' ? r.quotes.kit.price : r.quotes.missing.price;
    if (price > r.intent.budget) out.push(`Price is $${price.toFixed(2)}, over the $${r.intent.budget} budget. Reduce size or detail (about $${(r.quotes.kit.partsCost / Math.max(1, n)).toFixed(3)} of parts per piece).`);
  }
  if (r.dims.h <= 2 && n > 20) out.push('The model is almost flat. Give it height.');
  return out;
}
