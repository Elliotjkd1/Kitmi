import type { BomLine, DesignIntent, Inventory, Placement, ValidationReport } from './types';
import { COLOR_BY_ID, PART_BY_ID, RECT_BRICKS, RECT_PLATES, buyingNew, colorDistance, colorName, isAvailable } from './catalog';
import { VoxelGrid } from './voxel';
import { tileCaps } from './tiles';
import { heightUnits } from './heights';
import { buildScript, type ScriptBuild } from './script';
import { applyMasonry, placeDetails } from './details';
import { stockKey } from './decompose';
import { decompose, repairSeams, type Shortfall, type Stock } from './decompose';
import { components, connectionGraph, validate } from './validate';
import { assignSteps, verifySteps, type Step } from './instructions';
import { buildBom, isPremiumColor, ownedValue, quote, sellsNewOnly, type PricingConfig, type Quote } from './pricing';
import { knit } from './knit';
import { effectiveStock, totalPieces } from './inventory';
import { sourceLots, type Sourcing } from './sourcing';

export interface Alternative { label: string; detail: string; intent?: DesignIntent }

export interface DesignResult {
  intent: DesignIntent; // final intent actually built
  placements: Placement[];
  /** Real pieces in the box: placements plus the elements that complete special parts (window glass, doors...). */
  pieces: number;
  steps: Step[];
  bom: BomLine[];
  /** Where the pieces to buy would come from (a dated record, not live stock). */
  sourcing: Sourcing;
  validation: ValidationReport;
  quotes: { kit: Quote; missing: Quote; digital: Quote };
  ownedValue: number;
  status: 'ok' | 'adjusted' | 'infeasible';
  messages: string[];
  shortfalls: Shortfall[];
  substitutions: { from: number; to: number; count: number }[];
  alternatives: Alternative[];
  dims: { w: number; d: number; h: number; hUnits: number }; // h = layers; hUnits = height in brick heights (plates count 1/3)
  script: { issues: ScriptBuild['issues']; floatingRemoved: number; floatingNear: string[]; loosePartsRemoved: string[]; reliefMismatch?: number };
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Replace premium colours with the nearest standard colour (used to meet a budget). */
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
  build: ScriptBuild;
  pruned: string[];
}

/**
 * Several assemblies that each stand on the ground only touch side by side (a 1-stud strip tiled with 1xN plates on every
 * layer, say). Re-tile the bottom plate layer so plates reach across the strips, preferring plates that sit under parts of
 * several assemblies. Kept only if the assembly count drops.
 */
export function bridgeGroundLayer(placements: Placement[], maxLen = 99, extraAllowed = Infinity): Placement[] {
  const count = (ps: Placement[]) => components(connectionGraph(ps)).length;
  const before = count(placements);
  if (before <= 1) return placements;
  const flat = (p: Placement) => { const k = PART_BY_ID[p.part]?.kind; return (k === 'plate' || (k === 'brick' && p.part !== '98283')) ? k : null; };
  const bottom = placements.filter((p) => p.y === 0 && flat(p));
  if (bottom.length < 2) return placements;
  const comps = components(connectionGraph(placements));
  // only assemblies that stand on the ground can be joined there
  const onGround = new Set(bottom.map((p) => p.uid));
  if (comps.filter((c) => c.some((u) => onGround.has(u))).length < 2) return placements;
  const compOf = new Map<string, number>(); comps.forEach((c, i) => c.forEach((u) => compOf.set(u, i)));
  // which assembly owns each cell of the layer above
  const above = new Map<string, number>();
  for (const p of placements) if (p.y === 1) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) above.set(`${p.x + i},${p.z + j}`, compOf.get(p.uid)!);
  let out: Placement[] = placements;
  // plates first (thin bases are the usual seam), then brick courses
  for (const group of [...new Set(bottom.map((p) => `${flat(p)}|${p.color}`))].sort((a, b) => (a.startsWith('plate') ? 0 : 1) - (b.startsWith('plate') ? 0 : 1))) {
    if (count(out) <= 1) break;
    const kind = group.split('|')[0] as 'plate' | 'brick', color = Number(group.split('|')[1]);
    const mine = bottom.filter((p) => flat(p) === kind && p.color === color);
    if (mine.length < 2 || mine.some((p) => p.source === 'owned')) continue; // never re-cut owned pieces
    const plates = (kind === 'plate' ? RECT_PLATES : RECT_BRICKS.filter((pt) => Math.max(pt.w, pt.d) <= maxLen)).filter((pt) => isAvailable(pt.id, color)); // plates may stay long, as in decompose
    const keep = new Set(mine.map((p) => p.uid));
    // every way a plate can lie in this layer, scored once: how many assemblies it joins, and its cells with nothing above
    const all = new Set<string>();
    for (const p of mine) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) all.add(`${p.x + i},${p.z + j}`);
    const ways: { x: number; z: number; w: number; d: number; id: string; rot: 0 | 90; cells: string[]; joins: number; bare: number }[] = [];
    for (const k of all) {
      const [x, z] = k.split(',').map(Number);
      for (const pt of plates) for (const [w, d, rot] of [[pt.w, pt.d, 0], [pt.d, pt.w, 90]] as const) {
        const cells: string[] = [], seen = new Set<number>(); let bare = 0;
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { const c = `${x + i},${z + j}`; if (!all.has(c)) { i = w; break; } cells.push(c); const q = above.get(c); if (q !== undefined) seen.add(q); else bare++; }
        if (cells.length === w * d) ways.push({ x, z, w, d, id: pt.id, rot, cells, joins: seen.size, bare });
      }
    }
    if (!ways.some((v) => v.joins > 1 || (v.joins && v.bare))) continue; // nothing here can join anything
    // greedy tilings (best plate first) with different priorities; keep whichever joins the most assemblies
    const base = out; let bestN = count(out), bestLen = Infinity;
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let attempt = 0; attempt < 60; attempt++) {
      if (attempt >= 12 && bestN <= 1) break; // joined: a few more tries only look for fewer pieces
      const bareBonus = [0, 300, 3000][attempt % 3], noise = attempt < 3 ? 0 : [40, 150, 400, 900][attempt % 4]; // a little shuffling keeps the big plates; more only if that fails
      const free = new Set(all);
      const fresh: Placement[] = [];
      // a cell with nothing above it only stays attached if its piece also reaches under the model
      const ranked = ways.map((v) => ({ v, score: v.joins * 1000 + (v.joins ? v.bare * bareBonus : 0) + v.w * v.d + rnd() * noise })).sort((p, q) => q.score - p.score);
      for (const { v } of ranked) {
        if (!free.size) break;
        if (!v.cells.every((c) => free.has(c))) continue;
        const src = mine[0];
        fresh.push({ ...src, uid: `${src.uid}g${attempt}_${fresh.length}`, part: v.id, x: v.x, z: v.z, w: v.w, d: v.d, rot: v.rot });
        for (const c of v.cells) free.delete(c);
      }
      if (free.size) continue; // could not cover the layer with available parts
      const trial = [...base.filter((p) => !keep.has(p.uid)), ...fresh];
      // never add pieces (a hard piece cap may be exactly met)
      if (fresh.length > mine.length + extraAllowed) continue;
      const n = count(trial);
      // fewer assemblies wins; among equals, fewer pieces
      if (n < count(base) && (n < bestN || (n === bestN && fresh.length < bestLen))) { out = trial; bestN = n; bestLen = fresh.length; }
    }
  }
  return out;
}

/**
 * Over a hard piece cap by a little: re-cut plain courses (one colour and kind per layer) into fewer, larger parts,
 * biggest groups first, keeping a change only when it adds no separate assembly and no single-stud joint.
 * Owned pieces are never re-cut. Returns the placements unchanged when nothing helps.
 */
export function repackToCap(placements: Placement[], piecesOf: (ps: Placement[]) => number, cap: number, maxLen = 99): Placement[] {
  if (piecesOf(placements) <= cap) return placements;
  const health = (ps: Placement[]) => {
    const g = connectionGraph(ps);
    let weak = 0;
    for (const p of ps) if (p.y > 0 && [...g.adj.get(p.uid)!.values()].reduce((a, b) => a + b, 0) === 1) weak++;
    return { comps: components(g).length, weak };
  };
  const plain = (p: Placement) => { const k = PART_BY_ID[p.part]?.kind; return p.source !== 'owned' && (k === 'plate' || (k === 'brick' && p.part !== '98283')) ? k : null; };
  const groups = new Map<string, Placement[]>();
  for (const p of placements) { const k = plain(p); if (k) { const key = `${p.y}|${k}|${p.color}`; groups.set(key, [...(groups.get(key) ?? []), p]); } }
  let out = placements, h = health(out);
  for (const [key, mine] of [...groups.entries()].filter(([, g]) => g.length > 1).sort((a, b) => b[1].length - a[1].length)) {
    if (piecesOf(out) <= cap) break;
    const [, kind, colorS] = key.split('|'); const color = Number(colorS);
    const parts = (kind === 'plate' ? RECT_PLATES : RECT_BRICKS.filter((pt) => Math.max(pt.w, pt.d) <= maxLen)).filter((pt) => isAvailable(pt.id, color));
    const free = new Set<string>();
    for (const p of mine) for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) free.add(`${p.x + i},${p.z + j}`);
    const fresh: Placement[] = [];
    while (free.size) {
      let best: { x: number; z: number; w: number; d: number; id: string; rot: 0 | 90 } | null = null;
      for (const k of free) {
        const [x, z] = k.split(',').map(Number);
        for (const pt of parts) for (const [w, d, rot] of [[pt.w, pt.d, 0], [pt.d, pt.w, 90]] as const) {
          if (best && w * d <= best.w * best.d) continue;
          let ok = true;
          for (let i = 0; i < w && ok; i++) for (let j = 0; j < d; j++) if (!free.has(`${x + i},${z + j}`)) { ok = false; break; }
          if (ok) best = { x, z, w, d, id: pt.id, rot };
        }
      }
      if (!best) break;
      fresh.push({ ...mine[0], uid: `${mine[0].uid}r${fresh.length}`, part: best.id, x: best.x, z: best.z, w: best.w, d: best.d, rot: best.rot });
      for (let i = 0; i < best.w; i++) for (let j = 0; j < best.d; j++) free.delete(`${best.x + i},${best.z + j}`);
    }
    if (free.size || fresh.length >= mine.length) continue;
    const keep = new Set(mine.map((p) => p.uid));
    const trial = [...out.filter((p) => !keep.has(p.uid)), ...fresh];
    const th = health(trial);
    if (th.comps <= h.comps && th.weak <= h.weak) { out = trial; h = th; }
  }
  return out;
}

function buildPass(intent: DesignIntent, stock: Stock | null, cfg: PricingConfig, economy = false): Pass {
  const build = buildScript(intent.script, intent.mode !== 'owned');
  const grid = build.grid;
  // a colour the supplier has no small plain pieces in (Pearl Gold bricks, say) is swapped for the nearest one it has
  const swapped = new Map<string, { from: number; to: number; count: number }>();
  if (intent.mode !== 'owned') for (const [, y, , c] of grid.entries()) {
    const unit = grid.plates.has(y) ? '3024' : '3005';
    if (c.kind === 'detail' || c.kind === 'reserved' || isAvailable(unit, c.color)) continue;
    const to = Object.values(COLOR_BY_ID).filter((k) => !k.trans && isAvailable(unit, k.id)).reduce((b, k) => (colorDistance(c.color, k.id) < colorDistance(c.color, b) ? k.id : b), 15);
    const e = swapped.get(`${c.color}>${to}`) ?? { from: c.color, to, count: 0 }; e.count++; swapped.set(`${c.color}>${to}`, e);
    c.color = to;
  }
  const economized = economy ? economize(grid) : 0;
  const maxLen = intent.partSize === 'mixed' ? 99 : 4;
  const own = intent.mode === 'market' ? null : stock;
  let best: ReturnType<typeof decompose> | null = null;
  let bestScore = Infinity, bestPlates = grid.plates;
  // owned/hybrid: also try without plate layers (bricks instead), since collections often lack plates
  const plateLayers = new Set(grid.plates);
  const plateOpts = build.relief || intent.mode === 'market' || !plateLayers.size ? [true] : [true, false];
  const variants = build.relief ? [0, 1, 2] : grid.size > 6000 ? [0, 1] : [0, 1, 2, 3, 4, 5]; // fewer layout variants for very large models (speed)
  for (const usePlates of plateOpts) for (const variant of variants) {
    grid.plates = usePlates ? new Set(plateLayers) : new Set();
    const r = decompose(grid, { mode: intent.mode, stock: own, allowColorSubstitution: intent.allowColorSubstitution, variant, maxLen, bigPlates: !!build.relief });
    const v = validate(r.placements.map((p) => ({ ...p, step: 1 })), own);
    const sf = r.shortfalls.reduce((a, s) => a + s.cells, 0);
    const purchased = r.placements.filter((p) => p.source === 'purchase').length;
    const score = sf * 1e6 + v.floatingCount * 1e4 + (v.componentCount - 1) * 5e3 + v.weakConnections * 50 + purchased * 3 + r.placements.length;
    if (score < bestScore) { bestScore = score; best = r; bestPlates = grid.plates; }
  }
  grid.plates = bestPlates;
  let placements = applyMasonry(grid, best!.placements);
  // special parts go in after the plain bricks around them; the stock they use is what the bricks left over
  const used = new Map<string, number>();
  for (const p of placements) if (p.source === 'owned') used.set(stockKey(p.part, p.color), (used.get(stockKey(p.part, p.color)) ?? 0) + 1);
  const det = placeDetails(grid, build.details, intent.mode, own, used);
  placements = [...placements, ...det.placements];
  const shortfalls = [...best!.shortfalls, ...det.shortfalls];
  const substitutions = [...swapped.values(), ...best!.substitutions, ...det.substitutions];
  const detached = (ps: Placement[]) => {
    const g = connectionGraph(ps);
    const comps = components(g);
    const grounded = comps.filter((c) => c.some((u) => g.byUid.get(u)!.y === 0)).sort((a, b) => b.length - a.length);
    const main = new Set(grounded[0] ?? []);
    const det = new Set(ps.filter((p) => !main.has(p.uid)).map((p) => p.uid));
    return { count: det.size, detached: det };
  };
  const bridge = () => { if (intent.mode !== 'owned' && !build.relief) placements = bridgeGroundLayer(placements, maxLen, intent.maxPieces ? Math.max(0, intent.maxPieces - placements.length) : Infinity); };
  bridge(); // quick, and joins most splits; the slow piece-by-piece repair only gets what is left
  if (!build.relief && detached(placements).count > 0) { placements = repairSeams(placements, intent.mode, own, detached); bridge(); }
  if (build.relief) placements = knit(placements, intent.mode, own);
  // last resort: a tiny group that still floats (e.g. a roof edge resting only on a flower or beside a wall) is removed and
  // reported, so the model is always one build; the designer is told where it was
  const pruned: string[] = [];
  {
    const cg = connectionGraph(placements);
    const comps = components(cg).sort((a, b) => b.length - a.length);
    const limit = Math.max(4, Math.round(placements.length * 0.01));
    const drop = new Set<string>();
    for (const c of comps.slice(1)) {
      if (c.length > limit || c.some((u) => cg.byUid.get(u)!.y === 0)) continue;
      for (const u of c) drop.add(u);
      const p = cg.byUid.get(c[0])!;
      pruned.push(`${c.length} part(s) of "${p.feature}" near x${p.x} y${p.y} z${p.z}`);
    }
    if (drop.size) placements = placements.filter((p) => !drop.has(p.uid));
  }
  if (intent.smoothTops) placements = [...placements, ...tileCaps(placements, intent.mode, own, !!build.relief).tiles];
  if (intent.maxPieces && intent.mode !== 'owned') placements = repackToCap(placements, (ps) => buildBom(ps, cfg).reduce((a, l) => a + l.qty, 0), intent.maxPieces, maxLen);
  const steps = assignSteps(placements);
  const validation = validate(placements, own);
  const sv = verifySteps(placements, steps);
  if (!sv.ok) validation.issues.push(...sv.problems.map((m) => ({ level: 'error' as const, code: 'steps', message: m })));
  const bom = buildBom(placements, cfg);
  const quotes = { kit: quote('kit', bom, placements, cfg), missing: quote('missing', bom, placements, cfg), digital: quote('digital', bom, placements, cfg) };
  const b = grid.bounds();
  return { placements, shortfalls, substitutions, steps, validation, bom, quotes,
    dims: { w: b.maxX + 1, d: b.maxZ + 1, h: b.maxY + 1, hUnits: heightUnits(placements) }, economized, build, pruned };
}

const shortCells = (p: Pass) => p.shortfalls.reduce((a, s) => a + s.cells, 0);

/** Price the customer compares to their budget. */
export function budgetPrice(r: { intent: DesignIntent; quotes: DesignResult['quotes'] }) {
  if (r.intent.mode === 'owned') return 0;
  if (r.intent.mode === 'hybrid' || r.intent.budgetScope === 'additional') return r.quotes.missing.pieces ? r.quotes.missing.price : 0;
  return r.quotes.kit.price;
}

// ------------------------------------------------------------------ main entry

/** Turn a design into real pieces the chosen supplier could send, and check it. */
export function generateDesign(input: DesignIntent, inventory: Inventory, cfg: PricingConfig): DesignResult {
  return buyingNew(sellsNewOnly(cfg.supplier), () => generate(input, inventory, cfg));
}

function generate(input: DesignIntent, inventory: Inventory, cfg: PricingConfig): DesignResult {
  const intent = clone(input);
  intent.notes ??= [];
  const messages: string[] = [];
  const alternatives: Alternative[] = [];
  const stock = effectiveStock(inventory);
  const haveInventory = totalPieces(stock) > 0;
  let status: DesignResult['status'] = 'ok';

  if (intent.mode !== 'market' && !haveInventory) {
    messages.push('Your inventory is empty, so every piece is priced as a purchase. Add sets or pieces on the My bricks page.');
    if (intent.mode === 'owned') {
      const p = buildPass({ ...intent, mode: 'market' }, null, cfg);
      return finish(cfg, { ...intent, mode: 'market' }, p, 'infeasible', [...messages, 'An only-my-bricks build is impossible with no inventory.'], alternatives);
    }
  }

  let pass = buildPass(intent, stock, cfg);

  // ---- owned-only: never exceed inventory. If it doesn't fit, show it as "your bricks + missing pieces".
  if (intent.mode === 'owned' && shortCells(pass) > 0) {
    status = 'infeasible';
    const hybrid = { ...intent, mode: 'hybrid' as const };
    const missingCells = shortCells(pass);
    pass = buildPass(hybrid, stock, cfg);
    messages.push(`This design needs about ${missingCells} brick positions your collection can't cover. Shown as your bricks plus ${pass.quotes.missing.pieces} pieces to buy (≈$${pass.quotes.missing.partsCost.toFixed(2)} in parts). Ask for a smaller or simpler version to fit your bricks exactly.`);
    alternatives.push({ label: 'Buy only the missing pieces', detail: `${pass.quotes.missing.pieces} pieces, missing-parts order ≈ $${pass.quotes.missing.price.toFixed(2)}.`, intent: hybrid });
    return finish(cfg, hybrid, pass, status, messages, alternatives);
  }

  // ---- budget: first swap premium colours; otherwise report honestly (the designer is asked to resize)
  const over = () => intent.budget !== undefined && budgetPrice({ intent, quotes: pass.quotes }) > intent.budget;
  if (over()) {
    const start = budgetPrice({ intent, quotes: pass.quotes });
    const p2 = buildPass(intent, stock, cfg, true);
    if (p2.economized && budgetPrice({ intent, quotes: p2.quotes }) < start) {
      pass = p2;
      messages.push(`Swapped ${p2.economized} premium-colour cells to standard colours to save money.`);
    }
    if (over()) {
      status = 'infeasible';
      const end = budgetPrice({ intent, quotes: pass.quotes });
      const parts = (end === pass.quotes.kit.price ? pass.quotes.kit : pass.quotes.missing).partsCost; // of the quote the budget is compared to
      messages.push(`This comes to $${end.toFixed(2)}, over your $${intent.budget} budget. Parts are $${parts.toFixed(2)} of that; the other $${(end - parts).toFixed(2)} covers packing, labour, shipping, fees and running Kitmi.`);
      alternatives.push({ label: 'Digital instructions only', detail: `$${pass.quotes.digital.price.toFixed(2)}: build it with your own bricks or buy parts yourself.` });
      if (haveInventory && intent.mode === 'market') alternatives.push({ label: 'Use the bricks you own', detail: 'Only pieces you are missing are charged.', intent: { ...intent, mode: 'hybrid' } });
      alternatives.push({ label: `Raise the budget to $${Math.ceil(end)}`, detail: 'Keeps this design.', intent: { ...intent, budget: Math.ceil(end) } });
    } else status = 'adjusted';
  }

  if (pass.substitutions.length) messages.push(`Colour substitutions (${intent.mode === 'market' ? 'parts not made in the requested colour' : 'from your inventory'}): ${pass.substitutions.map((s) => `${s.count}× ${colorName(s.from)} → ${colorName(s.to)}`).join('; ')}.`);
  if (pass.build.floating.cells) messages.push(`Removed ${pass.build.floating.cells} cells that would have floated in mid-air (${pass.build.floating.near.join(', ')}).`);
  if (pass.pruned.length) messages.push(`Removed loose parts that could not attach: ${pass.pruned.join('; ')}.`);
  if (pass.build.issues.length) messages.push(`Design script problems: ${pass.build.issues.slice(0, 3).map((i) => `${i.label}: ${i.message}`).join('; ')}.`);
  if (intent.maxPieces) {
    const n = pass.bom.reduce((a, l) => a + l.qty, 0);
    messages.push(n > intent.maxPieces ? `Over the ${intent.maxPieces}-piece limit: ${n} pieces.` : `Within the ${intent.maxPieces}-piece limit: ${n} pieces.`);
    if (n > intent.maxPieces) {
      // a hard limit is a promise to the buyer: do not offer this as a kit until it fits
      status = 'infeasible';
      if (!alternatives.some((a) => a.label === 'Digital instructions only')) alternatives.push({ label: 'Digital instructions only', detail: `$${pass.quotes.digital.price.toFixed(2)}: build it with your own bricks, at ${n} pieces.` });
      alternatives.push({ label: `Trim to ${intent.maxPieces} pieces`, detail: `Ask the designer to remove ${n - intent.maxPieces} pieces, keeping the must-see features (use the button above the model).` });
    }
  }
  if (intent.targetPieces) {
    const n = pass.bom.reduce((a, l) => a + l.qty, 0), diff = Math.round(((n - intent.targetPieces) / intent.targetPieces) * 100);
    messages.push(`Piece target ${intent.targetPieces} (a guide, design comes first): built ${n} (${diff >= 0 ? '+' : ''}${diff}%).`);
  }
  messages.push(...intent.notes);
  return finish(cfg, intent, pass, status, messages, alternatives);
}

function finish(cfg: PricingConfig, intent: DesignIntent, p: Pass, status: DesignResult['status'], messages: string[], alternatives: Alternative[]): DesignResult {
  return {
    intent, placements: p.placements, pieces: p.bom.reduce((a, l) => a + l.qty, 0), steps: p.steps, bom: p.bom, sourcing: sourceLots(p.bom, cfg.supplier), validation: p.validation, quotes: p.quotes, ownedValue: ownedValue(p.bom),
    status, messages, shortfalls: p.shortfalls, substitutions: p.substitutions, alternatives, dims: p.dims,
    script: { issues: p.build.issues, floatingRemoved: p.build.floating.cells, floatingNear: p.build.floating.near, loosePartsRemoved: p.pruned, reliefMismatch: p.build.relief?.mismatch },
  };
}
