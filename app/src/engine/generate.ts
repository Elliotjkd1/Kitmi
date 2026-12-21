import type { BomLine, DesignIntent, Inventory, Placement, Subject, SubjectType, ValidationReport } from './types';
import { COLOR_BY_ID, colorDistance, colorName } from './catalog';
import { VoxelGrid } from './voxel';
import { plinth } from './primitives';
import { tileCaps } from './tiles';
import { heightUnits } from './heights';
import { RECIPE_BY_TYPE, buildSubject } from './templates';
import { decompose, repairSeams, type Shortfall, type Stock } from './decompose';
import { components, connectionGraph, validate } from './validate';
import { assignSteps, verifySteps, type Step } from './instructions';
import { buildBom, isPremiumColor, ownedValue, quote, type PricingConfig, type Quote } from './pricing';
import { effectiveStock, totalPieces } from './inventory';
import { DECORATIVE, describeSubject } from './parser';

export interface Alternative { label: string; detail: string; intent?: DesignIntent }

export interface DesignResult {
  intent: DesignIntent; // final intent actually built (after automatic adjustments)
  placements: Placement[];
  steps: Step[];
  bom: BomLine[];
  validation: ValidationReport;
  quotes: { kit: Quote; missing: Quote; digital: Quote };
  ownedValue: number;
  status: 'ok' | 'adjusted' | 'infeasible';
  messages: string[];
  shortfalls: Shortfall[];
  substitutions: { from: number; to: number; count: number }[];
  alternatives: Alternative[];
  dims: { w: number; d: number; h: number; hUnits: number }; // h = layers; hUnits = height in brick heights (plates count 1/3)
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

// ------------------------------------------------------------------ scene composition

export function composeScene(intent: DesignIntent): VoxelGrid {
  const world = new VoxelGrid();
  const placed = new Map<string, { x: number; y: number; z: number; w: number; d: number }>();
  let groundCount = 0;
  // a world layer is a plate layer only if every subject with cells in it wants plates there
  const plateVote = new Map<number, boolean>();
  const vote = (g: VoxelGrid, oy: number) => {
    const ys = new Set<number>(); for (const [, y] of g.entries()) ys.add(y);
    for (const y of ys) plateVote.set(y + oy, (plateVote.get(y + oy) ?? true) && g.plates.has(y));
  };
  intent.subjects.forEach((s, i) => {
    let g = buildSubject(s);
    if (i > 0 && s.relation === 'on') {
      // a mounted sub-model drops its own ground slab
      for (const [x, y, z, c] of [...g.entries()]) if (c.feature === 'base' || c.feature === 'stand') g.delete(x, y, z);
      if (!g.size) g = buildSubject(s);
      g.normalize();
    }
    const b = g.bounds();
    const w = b.maxX + 1, d = b.maxZ + 1;
    if (i === 0) { world.merge(g); vote(g, 0); placed.set(s.id, { x: 0, y: 0, z: 0, w, d }); groundCount++; return; }
    const parent = placed.get(s.attachTo ?? intent.subjects[0].id) ?? placed.get(intent.subjects[0].id)!;
    const wb = world.bounds();
    let ox = 0, oz = 0, oy = 0;
    const pcx = parent.x + parent.w / 2, pcz = parent.z + parent.d / 2;
    switch (s.relation) {
      case 'on': {
        ox = Math.round(pcx - w / 2); oz = Math.round(pcz - d / 2);
        // heightmap of what is already built under the child's footprint
        const tops = new Map<string, number>();
        for (const [x, y, z] of world.entries()) if (x >= ox && x < ox + w && z >= oz && z < oz + d) tops.set(`${x},${z}`, Math.max(tops.get(`${x},${z}`) ?? -1, y));
        const maxTop = Math.max(-1, ...tops.values());
        oy = maxTop + 1;
        // mount: fill gaps between the parent's surface and the child's bottom layer so studs connect
        for (const [x, y, z, c] of g.entries()) {
          if (y !== 0) continue;
          const top = tops.get(`${x + ox},${z + oz}`);
          if (top === undefined) continue;
          for (let yy = top + 1; yy < oy; yy++) world.set(x + ox, yy, z + oz, c.color, `${s.type}-mount`);
        }
        break;
      }
      case 'left': ox = wb.minX - w; oz = Math.round(pcz - d / 2); groundCount++; break;
      case 'front': oz = wb.maxZ + 1; ox = Math.round(pcx - w / 2); groundCount++; break;
      case 'behind': oz = wb.minZ - d; ox = Math.round(pcx - w / 2); groundCount++; break;
      default: ox = wb.maxX + 1; oz = Math.round(pcz - d / 2); groundCount++;
    }
    for (const [x, y, z, c] of g.entries()) world.set(x + ox, y + oy, z + oz, c.color, `${s.type}${i}:${c.feature}`, c.kind, c.facing);
    vote(g, oy);
    placed.set(s.id, { x: ox, y: oy, z: oz, w, d });
  });
  world.plates = new Set([...plateVote].filter(([, v]) => v).map(([y]) => y));
  if (groundCount > 1) {
    // shared display base so side-by-side subjects form one connected build
    const shifted = new VoxelGrid();
    // two-layer base in running bond so the base itself interlocks across the seams between subjects
    shifted.merge(world, 0, 2, 0);
    const baseColor = intent.subjects[0].colors.base ?? RECIPE_BY_TYPE[intent.subjects[0].type].colors.base ?? 72;
    plinth(shifted, baseColor, 'scene-base', 1, 1);
    plinth(shifted, baseColor, 'scene-base', 0, 0);
    shifted.normalize();
    return markBasePlates(shifted);
  }
  world.normalize();
  return markBasePlates(world);
}

/** Layers that hold nothing but a display base become plate layers: a thin base, as real display builds use. */
function markBasePlates(g: VoxelGrid): VoxelGrid {
  const mixed = new Set<number>(), seen = new Set<number>();
  for (const [, y, , c] of g.entries()) { seen.add(y); if (!/(^|:)(base|scene-base|stand)$/.test(c.feature)) mixed.add(y); }
  for (const y of seen) if (!mixed.has(y)) g.plates.add(y);
  return g;
}

/** Replace premium colours with the nearest standard colour ("make it cheaper" / "replace expensive pieces"). */
function economize(g: VoxelGrid): number {
  const standard = Object.values(COLOR_BY_ID).filter((c) => !isPremiumColor(c.id) && !c.trans).map((c) => c.id);
  let n = 0;
  for (const c of g.cells.values()) if (isPremiumColor(c.color)) {
    c.color = standard.reduce((best, id) => (colorDistance(c.color, id) < colorDistance(c.color, best) ? id : best), standard[0]); n++;
  }
  return n;
}

// ------------------------------------------------------------------ single build pass

interface Pass {
  placements: Placement[]; shortfalls: Shortfall[]; substitutions: DesignResult['substitutions']; steps: Step[];
  validation: ValidationReport; bom: BomLine[]; quotes: DesignResult['quotes']; dims: DesignResult['dims']; economized: number;
}

/** fast = 2 layout variants and no seam repair (used inside search loops); the final design always gets a full pass. */
function buildPass(intent: DesignIntent, stock: Stock | null, cfg: PricingConfig, fast = false): Pass {
  const grid = composeScene(intent);
  const economized = intent.notes.includes('economy') ? economize(grid) : 0;
  let best: ReturnType<typeof decompose> | null = null;
  let bestScore = Infinity;
  // owned/hybrid: also try without plate layers (bricks instead), since collections often lack plates
  const plateLayers = new Set(grid.plates);
  const plateOpts = intent.mode === 'market' || !plateLayers.size ? [true] : [true, false];
  for (const usePlates of plateOpts) for (const variant of fast ? [0, 1] : [0, 1, 2, 3, 4, 5, 6, 7]) {
    grid.plates = usePlates ? new Set(plateLayers) : new Set();
    const r = decompose(grid, { mode: intent.mode, stock: intent.mode === 'market' ? null : stock, allowColorSubstitution: intent.allowColorSubstitution, variant });
    const v = validate(r.placements.map((p) => ({ ...p, step: 1 })), intent.mode === 'market' ? null : stock);
    const sf = r.shortfalls.reduce((a, s) => a + s.cells, 0);
    const purchased = r.placements.filter((p) => p.source === 'purchase').length;
    const score = sf * 1e6 + v.floatingCount * 1e4 + (v.componentCount - 1) * 5e3 + v.weakConnections * 50 + purchased * 3 + r.placements.length;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  let placements = best!.placements;
  const detached = (ps: Placement[]) => {
    const g = connectionGraph(ps);
    const comps = components(g);
    const grounded = comps.filter((c) => c.some((u) => g.byUid.get(u)!.y === 0)).sort((a, b) => b.length - a.length);
    const main = new Set(grounded[0] ?? []);
    const det = new Set(ps.filter((p) => !main.has(p.uid)).map((p) => p.uid));
    return { count: det.size, detached: det };
  };
  if (!fast && detached(placements).count > 0) placements = repairSeams(placements, intent.mode, intent.mode === 'market' ? null : stock, detached);
  if (intent.smoothTops) placements = [...placements, ...tileCaps(placements, intent.mode, intent.mode === 'market' ? null : stock).tiles];
  const steps = assignSteps(placements);
  const validation = validate(placements, intent.mode === 'market' ? null : stock);
  const sv = verifySteps(placements, steps);
  if (!sv.ok) validation.issues.push(...sv.problems.map((m) => ({ level: 'error' as const, code: 'steps', message: m })));
  const bom = buildBom(placements, cfg);
  const quotes = { kit: quote('kit', bom, placements, cfg), missing: quote('missing', bom, placements, cfg), digital: quote('digital', bom, placements, cfg) };
  const b = grid.bounds();
  return { placements, shortfalls: best!.shortfalls, substitutions: best!.substitutions, steps, validation, bom, quotes, dims: { w: b.maxX + 1, d: b.maxZ + 1, h: b.maxY + 1, hUnits: heightUnits(placements) }, economized };
}

const shortCells = (p: Pass) => p.shortfalls.reduce((a, s) => a + s.cells, 0);

/** Price the customer compares to their budget. */
function budgetPrice(intent: DesignIntent, p: Pass) {
  if (intent.mode === 'owned') return 0;
  if (intent.mode === 'hybrid' || intent.budgetScope === 'additional') return p.quotes.missing.pieces ? p.quotes.missing.price : 0;
  return p.quotes.kit.price;
}

function scaleAll(intent: DesignIntent, f: number) {
  let changed = false;
  for (const s of intent.subjects) { const n = Math.max(0.5, +(s.scale * f).toFixed(3)); if (n < s.scale) { s.scale = n; changed = true; } }
  return changed;
}

function dropDecorations(intent: DesignIntent): string[] {
  const dropped: string[] = [];
  for (const s of intent.subjects) {
    const r = RECIPE_BY_TYPE[s.type];
    for (const f of DECORATIVE) {
      if (!r.features[f] || s.features[f] !== undefined) continue;
      // a feature whose colour the customer specified ("blue roofs") counts as requested
      const stem = f.replace(/s$/, '');
      if (Object.keys(s.colors).some((role) => role.startsWith(stem))) continue;
      s.features[f] = false; dropped.push(`${s.label.toLowerCase()} ${f}`);
    }
  }
  return dropped;
}

// ------------------------------------------------------------------ main entry

export function generateDesign(input: DesignIntent, inventory: Inventory, cfg: PricingConfig): DesignResult {
  const intent = clone(input);
  const messages: string[] = [];
  const alternatives: Alternative[] = [];
  const stock = effectiveStock(inventory);
  const haveInventory = totalPieces(stock) > 0;
  let status: DesignResult['status'] = 'ok';

  if (intent.mode !== 'market' && !haveInventory) {
    messages.push('Your inventory is empty, so every piece is priced as a purchase. Add sets or pieces on the Inventory page.');
    if (intent.mode === 'owned') {
      const p = buildPass({ ...intent, mode: 'market' }, null, cfg);
      return finish({ ...intent, mode: 'market' }, p, 'infeasible', [...messages, 'An owned-only build is impossible with no inventory.'], alternatives);
    }
  }

  let pass = buildPass(intent, stock, cfg);

  // ---- owned-only: never exceed inventory; shrink / simplify until it fits
  if (intent.mode === 'owned' && shortCells(pass) > 0) {
    const original = clone(intent);
    const firstShort = shortCells(pass);
    let tries = 0;
    while (shortCells(pass) > 0 && tries < 6 && scaleAll(intent, 0.85)) { pass = buildPass(intent, stock, cfg, true); tries++; }
    if (shortCells(pass) > 0) { const d = dropDecorations(intent); if (d.length) { pass = buildPass(intent, stock, cfg, true); if (!shortCells(pass)) messages.push(`Removed decorative details to fit your bricks: ${d.join(', ')}.`); } }
    if (shortCells(pass) === 0) { pass = buildPass(intent, stock, cfg);
      status = 'adjusted';
      messages.push(`The full-size design needed ${firstShort} brick positions you don't have pieces for, so I reduced it to ${Math.round(intent.subjects[0].scale * 100)}% scale to fit your inventory.`);
    } else {
      // Still impossible: show the original design as a hybrid build so the customer sees exactly what is missing.
      status = 'infeasible';
      const hybrid = { ...original, mode: 'hybrid' as const };
      pass = buildPass(hybrid, stock, cfg);
      messages.push(`This can't be built from your bricks alone, even at the smallest size I tried. Shown below as your bricks plus ${pass.quotes.missing.pieces} pieces to buy (≈$${pass.quotes.missing.partsCost.toFixed(2)} in parts).`);
      alternatives.push({ label: 'Buy only the missing pieces', detail: `Switch to hybrid mode: ${pass.quotes.missing.pieces} pieces, missing-parts order ≈ $${pass.quotes.missing.price.toFixed(2)}.`, intent: hybrid });
      const auto = autoOwned(inventory, cfg, 2);
      for (const a of auto) alternatives.push({ label: `Fits your bricks: ${describeSubject(a.intent.subjects[0])}`, detail: `${a.placements.length} pieces, $0 additional.`, intent: a.intent });
      return finish(hybrid, pass, status, messages, alternatives);
    }
  }

  // ---- budget
  if (intent.budget !== undefined && budgetPrice(intent, pass) > intent.budget) {
    const startPrice = budgetPrice(intent, pass);
    const steps: string[] = [];
    if (!intent.notes.includes('economy')) {
      intent.notes.push('economy');
      const p2 = buildPass(intent, stock, cfg);
      if (p2.economized) { pass = p2; steps.push(`swapped ${p2.economized} premium-colour cells to standard colours`); }
    }
    let guard = 0;
    while (budgetPrice(intent, pass) > intent.budget && guard < 8 && scaleAll(intent, 0.88)) { pass = buildPass(intent, stock, cfg, true); guard++; }
    if (guard) steps.push(`reduced the size to ${Math.round(intent.subjects[0].scale * 100)}% scale`);
    if (budgetPrice(intent, pass) > intent.budget) { const d = dropDecorations(intent); if (d.length) { pass = buildPass(intent, stock, cfg); steps.push(`removed optional details (${d.join(', ')})`); } }
    if (guard) pass = buildPass(intent, stock, cfg);
    const endPrice = budgetPrice(intent, pass);
    if (endPrice <= intent.budget) {
      status = 'adjusted';
      messages.push(`To meet your $${intent.budget} budget (was $${startPrice.toFixed(2)}), I ${steps.join(', then ')}. Features you asked for were kept.`);
    } else {
      status = 'infeasible';
      messages.push(`I couldn't get this under $${intent.budget}: the lowest I reached was $${endPrice.toFixed(2)} after I ${steps.join(', ') || 'tried every reduction'}. Fixed costs (packing, labour, shipping, payment fees ≈ $${(pass.quotes.kit.packaging + pass.quotes.kit.labor + pass.quotes.kit.shipping + pass.quotes.kit.cac).toFixed(2)}) dominate small kits.`);
      alternatives.push({ label: 'Digital instructions only', detail: `$${pass.quotes.digital.price.toFixed(2)} — build it with your own bricks or buy parts yourself.` });
      if (haveInventory && intent.mode === 'market') alternatives.push({ label: 'Use the bricks you own', detail: 'Hybrid mode only charges for pieces you are missing.', intent: { ...intent, mode: 'hybrid' } });
      alternatives.push({ label: `Raise the budget to $${Math.ceil(endPrice)}`, detail: 'Keeps the reduced design shown.', intent: { ...intent, budget: Math.ceil(endPrice) } });
    }
  }

  // ---- hybrid: suggest a version needing fewer purchases
  if (intent.mode === 'hybrid' && pass.quotes.missing.pieces > 0 && haveInventory) {
    const ownedTry = clone(intent); ownedTry.mode = 'owned'; ownedTry.budget = undefined;
    let p = buildPass(ownedTry, stock, cfg, true); let k = 0;
    while (shortCells(p) > 0 && k < 5 && scaleAll(ownedTry, 0.85)) { p = buildPass(ownedTry, stock, cfg, true); k++; }
    if (!shortCells(p)) alternatives.push({ label: 'Zero-purchase version', detail: `At ${Math.round(ownedTry.subjects[0].scale * 100)}% scale this builds entirely from your bricks (${p.placements.length} pieces).`, intent: ownedTry });
  }

  if (pass.substitutions.length) messages.push(`Colour substitutions (from your inventory): ${pass.substitutions.map((s) => `${s.count}× ${colorName(s.from)} → ${colorName(s.to)}`).join('; ')}.`);
  if (intent.unsupported.length) messages.push(`Not included (not supported yet): ${intent.unsupported.join(', ')}.`);
  messages.push(...intent.notes.filter((n) => n !== 'economy'));
  return finish(intent, pass, status, messages, alternatives);
}

function finish(intent: DesignIntent, p: Pass, status: DesignResult['status'], messages: string[], alternatives: Alternative[]): DesignResult {
  return {
    intent, placements: p.placements, steps: p.steps, bom: p.bom, validation: p.validation, quotes: p.quotes, ownedValue: ownedValue(p.bom),
    status, messages, shortfalls: p.shortfalls, substitutions: p.substitutions, alternatives, dims: p.dims,
  };
}

// ------------------------------------------------------------------ "build something from what I own"

const AUTO_TYPES: SubjectType[] = ['house', 'castle', 'spaceship', 'car', 'tower', 'robot', 'boat', 'turtle', 'tree', 'pyramid', 'bridge', 'dog', 'heart', 'wall'];

/** Search subject types and scales for designs that are fully buildable from owned stock; best (most pieces used) first. */
export function autoOwned(inventory: Inventory, cfg: PricingConfig, limit = 3): DesignResult[] {
  const stock = effectiveStock(inventory);
  if (!totalPieces(stock)) return [];
  const found: { r: DesignResult; score: number }[] = [];
  for (const type of AUTO_TYPES) {
    for (const scale of [1.2, 1, 0.8, 0.65, 0.5]) {
      const s: Subject = { id: `auto-${type}`, type, scale, colors: {}, params: {}, features: {}, label: RECIPE_BY_TYPE[type].label };
      const intent: DesignIntent = { subjects: [s], mode: 'owned', allowColorSubstitution: true, hollow: true, unsupported: [], notes: [] };
      const p = buildPass(intent, stock, cfg, true);
      if (shortCells(p) || p.validation.floatingCount) continue;
      const subs = p.substitutions.reduce((a, x) => a + x.count, 0);
      found.push({ r: finish(intent, p, 'ok', [`Built entirely from your inventory (${p.placements.length} of ${totalPieces(stock)} pieces).`], []), score: p.placements.length - subs * 0.5 });
      break; // largest feasible scale for this type
    }
  }
  // full-quality pass for the winners only
  return found.sort((a, b) => b.score - a.score).slice(0, limit).map((f) => { const p = buildPass(f.r.intent, stock, cfg); return finish(f.r.intent, p, 'ok', f.r.messages, []); });
}
