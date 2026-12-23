import type { Cell, ColorId, InventoryMode, PartDef, PartId, Placement } from './types';
import { BACKING_PLATES, PART_BY_ID, RECT_BRICKS, RECT_PLATES, colorDistance, isAvailable } from './catalog';
import { FACING_VEC } from './primitives';
import { VoxelGrid } from './voxel';

export type Stock = Map<string, number>; // "part|color" -> available quantity
export const stockKey = (part: PartId, color: ColorId) => `${part}|${color}`;

export interface DecomposeOptions {
  mode: InventoryMode;
  stock: Stock | null; // owned inventory (copied; never mutated)
  allowColorSubstitution: boolean;
  bigPlates?: boolean; // flat pictures: large backing plates hold the layers together
  variant: number; // alters orientation preference / scan order to explore alternative layouts
  maxLen?: number; // longest part allowed (studs); 4 gives realistic, detailed builds
}

export interface Shortfall { color: ColorId; cells: number; feature: string }

export interface DecomposeResult {
  placements: Placement[];
  shortfalls: Shortfall[]; // cells that could not be covered under owned-only constraints
  substitutions: { from: ColorId; to: ColorId; count: number }[];
}

interface Candidate { part: PartDef; w: number; d: number; rot: 0 | 90 }

/**
 * Convert voxels into brick placements, layer by layer (bottom-up).
 * - slope cells pair with their inward neighbour into Slope 2x1 (3040), merged into 2x2 (3039) where possible
 * - remaining cells are greedily covered by the largest fitting rectangular brick of the same colour
 * - alternate layers prefer perpendicular orientations so vertical seams are staggered (interlocking)
 * - in owned/hybrid modes the stock is consulted so owned parts are preferred; owned mode never exceeds stock
 */
export function decompose(grid: VoxelGrid, opts: DecomposeOptions): DecomposeResult {
  const stock: Stock | null = opts.stock ? new Map(opts.stock) : null;
  const placements: Placement[] = [];
  const shortfallMap = new Map<string, Shortfall>();
  const subMap = new Map<string, { from: ColorId; to: ColorId; count: number }>();
  const assigned = new Set<string>();
  let uid = 0;

  const owned = (part: PartId, color: ColorId) => (stock?.get(stockKey(part, color)) ?? 0) > 0;
  const take = (part: PartId, color: ColorId) => { const k = stockKey(part, color); stock!.set(k, (stock!.get(k) ?? 0) - 1); };

  const layers = new Map<number, [number, number, Cell][]>();
  for (const [x, y, z, c] of grid.entries()) {
    if (c.kind === 'detail' || c.kind === 'reserved') continue; // special parts are placed whole afterwards (details.ts)
    if (!layers.has(y)) layers.set(y, []);
    layers.get(y)!.push([x, z, c]);
  }

  const place = (part: PartId, color: ColorId, x: number, y: number, z: number, w: number, d: number, rot: Placement['rot'], feature: string,
    requested: ColorId, facing?: Placement['facing']) => {
    let source: Placement['source'] = 'purchase';
    if (stock && opts.mode !== 'market' && owned(part, color)) { take(part, color); source = 'owned'; }
    const p: Placement = { uid: `b${++uid}`, part, color, x, y, z, w, d, rot, facing, feature, step: 0, source };
    if (requested !== color) {
      p.substitutedFrom = requested;
      const k = `${requested}>${color}`;
      const e = subMap.get(k) ?? { from: requested, to: color, count: 0 };
      e.count++; subMap.set(k, e);
    }
    placements.push(p);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { assigned.add(VoxelGrid.key(x + i, y, z + j)); owner.set(VoxelGrid.key(x + i, y, z + j), p.uid); }
  };
  const owner = new Map<string, string>(); // cell -> uid of the brick occupying it

  /** Number of distinct bricks directly below a footprint — bridging several ties the structure together. */
  const distinctBelow = (x0: number, y: number, z0: number, w: number, d: number) => {
    if (y === 0) return 0;
    const s = new Set<string>();
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { const u = owner.get(VoxelGrid.key(x0 + i, y - 1, z0 + j)); if (u) s.add(u); }
    return s.size;
  };

  /** Can this part/colour be used for this brick under the current mode? */
  const usable = (part: PartId, color: ColorId) => {
    if (opts.mode === 'owned') return owned(part, color);
    return isAvailable(part, color) || owned(part, color);
  };

  const sortedYs = [...layers.keys()].sort((a, b) => a - b);
  for (const y of sortedYs) {
    const cells = layers.get(y)!;
    const parity = (y + opts.variant) % 2;
    const plateLayer = grid.plates.has(y);
    // a plate layer uses plates only (slope cells become plates too); maxLen keeps parts small for detail
    const RECTS = plateLayer ? (opts.bigPlates ? BACKING_PLATES : RECT_PLATES) : RECT_BRICKS.filter((p) => Math.max(p.w, p.d) <= (opts.maxLen ?? 99)); // plates may stay long
    const cellAt = (x: number, z: number) => grid.get(x, y, z);
    const free = (x: number, z: number) => { const c = grid.get(x, y, z); return !!c && c.kind !== 'detail' && c.kind !== 'reserved' && !assigned.has(VoxelGrid.key(x, y, z)); };

    // ---- 1. slopes
    const slopes = plateLayer ? [] : cells.filter(([, , c]) => c.kind === 'slope' && c.facing).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [x, z, c] of slopes) {
      if (!free(x, z)) continue;
      const [fx, fz] = FACING_VEC[c.facing!];
      const ix = x - fx, iz = z - fz; // inward neighbour
      const inner = cellAt(ix, iz);
      if (!inner || !free(ix, iz) || inner.color !== c.color || (inner.kind === 'slope' && inner.facing !== c.facing)) continue;
      // try a 2x2 slope with the lateral neighbour
      const [lx, lz] = fx === 0 ? [1, 0] : [0, 1];
      const nb = cellAt(x + lx, z + lz), nbIn = cellAt(ix + lx, iz + lz);
      const x0 = Math.min(x, ix), z0 = Math.min(z, iz);
      if (nb && nbIn && nb.kind === 'slope' && nb.facing === c.facing && nb.color === c.color && nbIn.color === c.color &&
        (nbIn.kind === 'solid' || nbIn.facing === c.facing) && free(x + lx, z + lz) && free(ix + lx, iz + lz) && usable('3039', c.color)) {
        place('3039', c.color, x0, y, z0, 2, 2, fx === 0 ? 0 : 90, c.feature, c.color, c.facing);
        continue;
      }
      if (usable('3040', c.color)) place('3040', c.color, x0, y, z0, fx === 0 ? 1 : 2, fx === 0 ? 2 : 1, fx === 0 ? 0 : 90, c.feature, c.color, c.facing);
    }

    // ---- 1b. the backing of a flat picture: big plates on a grid that shifts half a plate on every other layer, so no
    // seam runs through both layers
    if (opts.bigPlates && plateLayer) {
      const off = y % 2 === 0 ? 0 : 4;
      for (const part of RECTS.filter((p) => p.w >= 4 && p.d >= 4)) for (const [w, d, rot] of (part.w === part.d ? [[part.w, part.d, 0]] : [[part.w, part.d, 0], [part.d, part.w, 90]]) as [number, number, 0 | 90][]) {
        const step = part.w === 8 && part.d === 8 ? 8 : 4;
        for (const [x, z, c] of cells) {
          if ((x - off) % step || (z - off) % step || !(opts.mode === 'market' ? usable(part.id, c.color) : owned(part.id, c.color))) continue;
          let fits = true;
          for (let i = 0; i < w && fits; i++) for (let j = 0; j < d; j++) if (!free(x + i, z + j) || cellAt(x + i, z + j)!.color !== c.color) { fits = false; break; }
          if (fits) place(part.id, c.color, x, y, z, w, d, rot, c.feature, c.color);
        }
      }
    }

    // ---- 2. rectangular bricks
    // Cells with nothing directly below are tiled FIRST, with bricks allowed to shift so they reach back over
    // supported cells — otherwise a brick can end up entirely under an overhang, touching the model only sideways.
    // ground layer: a cell is "anchored" if something sits on it; upper layers: if something is below it
    const supported = (x: number, z: number) => (y === 0 ? grid.has(x, 1, z) : grid.has(x, y - 1, z));
    const dir = opts.variant & 2 ? -1 : 1; // variants with bit 2 scan in reverse to explore other layouts
    const anchorPenalty = opts.variant >= 4 ? 3 : 1.5; // variants 4-7 protect support cells more strongly (competing overhangs)
    const scan = parity === 0
      ? (a: [number, number, Cell], b: [number, number, Cell]) => dir * (a[1] - b[1] || a[0] - b[0])
      : (a: [number, number, Cell], b: [number, number, Cell]) => dir * (a[0] - b[0] || a[1] - b[1]);
    const freeCells = cells.filter(([x, z]) => free(x, z));
    const order = [...freeCells.filter(([x, z]) => !supported(x, z)).sort(scan), ...freeCells.filter(([x, z]) => supported(x, z)).sort(scan)];
    for (const [ax, az, c] of order) {
      if (!free(ax, az)) continue;
      const x = ax, z = az;
      const fitsAt = (cand: Candidate, color: ColorId, x0: number, z0: number) => {
        for (let i = 0; i < cand.w; i++) for (let j = 0; j < cand.d; j++) {
          const cc = cellAt(x0 + i, z0 + j);
          if (!cc || !free(x0 + i, z0 + j) || cc.color !== color) return false;
        }
        return true;
      };
      if (!supported(ax, az)) {
        // find the largest brick containing the anchor and at least one supported cell
        // score = area - 1.5 × anchored cells used: reach support, but leave anchored cells for other overhangs
        let best: { x0: number; z0: number; score: number; cand: Candidate } | null = null;
        for (const part of RECTS) for (const [w, d, rot] of [[part.w, part.d, 0], [part.d, part.w, 90]] as const) {
          const allowed = opts.mode === 'owned' ? owned(part.id, c.color) : usable(part.id, c.color);
          if (!allowed) continue;
          for (let ox = 0; ox < w; ox++) for (let oz = 0; oz < d; oz++) {
            const x0 = ax - ox, z0 = az - oz;
            if (!fitsAt({ part, w, d, rot }, c.color, x0, z0)) continue;
            let sup = 0;
            for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (supported(x0 + i, z0 + j)) sup++;
            const score = w * d - anchorPenalty * sup + 4 * distinctBelow(x0, y, z0, w, d);
            if (sup && (!best || score > best.score)) best = { x0, z0, score, cand: { part, w, d, rot } };
          }
        }
        if (best) { place(best.cand.part.id, c.color, best.x0, y, best.z0, best.cand.w, best.cand.d, best.cand.rot, c.feature, c.color); continue; }
      }
      const cands: Candidate[] = [];
      for (const part of RECTS) {
        const a: Candidate = { part, w: part.w, d: part.d, rot: 0 };
        const b: Candidate = { part, w: part.d, d: part.w, rot: 90 };
        if (part.w === part.d) cands.push(a);
        else if (parity === 0) cands.push(a, b);
        else cands.push(b, a);
      }
      // candidates extend away from the anchor in the scan direction
      const originOf = (cd: Candidate): [number, number] => (dir > 0 ? [x, z] : [x - cd.w + 1, z - cd.d + 1]);
      let geo = cands.filter((cd) => { const [x0, z0] = originOf(cd); return fitsAt(cd, c.color, x0, z0); });
      // running bond: on alternate layers, a run starts with a short brick so vertical joints are offset
      const sameAt = (xx: number, zz: number) => cellAt(xx, zz)?.color === c.color;
      let runX = 0, runZ = 0;
      while (sameAt(x + dir * runX, z) && runX < 12) runX++;
      while (sameAt(x, z + dir * runZ) && runZ < 12) runZ++;
      const axisX = runX >= runZ;
      const runStart = axisX ? !sameAt(x - dir, z) : !sameAt(x, z - dir);
      const bridgesAvailable = geo.some((cd) => { const [x0, z0] = originOf(cd); return distinctBelow(x0, y, z0, cd.w, cd.d) >= 2; });
      if (!(opts.bigPlates && plateLayer) && parity === 1 && runStart && Math.max(runX, runZ) >= 4 && !bridgesAvailable) {
        const short = geo.filter((cd) => (axisX ? cd.w : cd.d) <= 2);
        if (short.length) geo = short;
      }
      // prefer bricks that bridge several bricks below (interlocking), then larger bricks
      const scoreOf = (cd: Candidate) => { const [x0, z0] = originOf(cd); return cd.w * cd.d + 4 * distinctBelow(x0, y, z0, cd.w, cd.d); };
      const pick = (list: Candidate[]) => list.reduce<Candidate | undefined>((b, cd) => (!b || scoreOf(cd) > scoreOf(b) ? cd : b), undefined);
      let choice: Candidate | undefined;
      let color = c.color;
      if (opts.mode === 'hybrid' || opts.mode === 'owned') choice = pick(geo.filter((cd) => owned(cd.part.id, c.color)));
      if (!choice && opts.mode !== 'owned') choice = pick(geo.filter((cd) => isAvailable(cd.part.id, c.color)));
      if (!choice && opts.mode === 'owned' && opts.allowColorSubstitution && stock) {
        // nearest owned colour for the largest fitting footprint (geometry is shared, colour is per-brick)
        let best: { cd: Candidate; col: ColorId; dist: number } | undefined;
        for (const cd of geo) {
          for (const [k, q] of stock) {
            if (q <= 0) continue;
            const [pid, col] = k.split('|');
            if (pid !== cd.part.id) continue;
            const dist = colorDistance(c.color, Number(col));
            if (!best || dist < best.dist - 1e-9) best = { cd, col: Number(col), dist };
          }
          if (best) break; // prefer the largest footprint that has any substitute
        }
        if (best) { choice = best.cd; color = best.col; }
      }
      if (!choice) {
        const k = `${c.color}|${c.feature}`;
        const sf = shortfallMap.get(k) ?? { color: c.color, cells: 0, feature: c.feature };
        sf.cells++; shortfallMap.set(k, sf);
        assigned.add(VoxelGrid.key(x, y, z)); // leave unfilled
        continue;
      }
      const [px, pz] = originOf(choice);
      place(choice.part.id, color, px, y, pz, choice.w, choice.d, choice.rot, c.feature, c.color);
    }
  }

  return { placements, shortfalls: [...shortfallMap.values()], substitutions: [...subMap.values()] };
}

/**
 * Seam-shift repair. For bricks not connected to the main grounded assembly, join each with an adjacent
 * same-colour brick in its layer (when the pair forms a 1- or 2-wide strip) and re-split the strip at another seam.
 * A change is kept only if the number of detached bricks drops. Owned-stock limits are respected.
 */
export function repairSeams(placements: Placement[], mode: InventoryMode, stock: Stock | null,
  detachedCount: (ps: Placement[]) => { count: number; detached: Set<string> }, maxIter = 40): Placement[] {
  let ps = placements.map((p) => ({ ...p }));
  let state = detachedCount(ps);
  // bricks re-split into bricks, plates into plates
  let LIST = RECT_BRICKS;
  const lengthsFor = (width: number) => LIST.filter((b) => Math.min(b.w, b.d) === width).map((b) => Math.max(b.w, b.d));
  const partFor = (len: number, width: number) => LIST.find((b) => Math.min(b.w, b.d) === width && Math.max(b.w, b.d) === len);
  const splittable = (p: Placement) => { const k = PART_BY_ID[p.part]?.kind; return k === 'brick' || k === 'plate'; };
  const ownedUse = () => { const m = new Map<string, number>(); for (const p of ps) if (p.source === 'owned') m.set(stockKey(p.part, p.color), (m.get(stockKey(p.part, p.color)) ?? 0) + 1); return m; };
  for (let iter = 0; iter < maxIter && state.count > 0; iter++) {
    let improved = false;
    outer: for (const b of ps.filter((p) => state.detached.has(p.uid) && splittable(p))) {
      LIST = PART_BY_ID[b.part].kind === 'plate' ? RECT_PLATES : RECT_BRICKS;
      for (const a of ps) {
        if (a === b || a.y !== b.y || a.color !== b.color || PART_BY_ID[a.part]?.kind !== PART_BY_ID[b.part].kind) continue;
        let axis: 'x' | 'z' | null = null;
        if (a.z === b.z && a.d === b.d && (a.x + a.w === b.x || b.x + b.w === a.x) && a.d <= 2) axis = 'x';
        else if (a.x === b.x && a.w === b.w && (a.z + a.d === b.z || b.z + b.d === a.z) && a.w <= 2) axis = 'z';
        if (!axis) continue;
        const width = axis === 'x' ? a.d : a.w;
        const start = axis === 'x' ? Math.min(a.x, b.x) : Math.min(a.z, b.z);
        const total = axis === 'x' ? a.w + b.w : a.d + b.d;
        const lens = lengthsFor(width).filter((l) => l < total && lengthsFor(width).includes(total - l));
        const origLen = axis === 'x' ? (a.x < b.x ? a.w : b.w) : (a.z < b.z ? a.d : b.d);
        for (const l1 of lens) {
          if (l1 === origLen) continue;
          const p1 = partFor(l1, width)!, p2 = partFor(total - l1, width)!;
          const mk = (src: Placement, part: PartDef, off: number, len: number): Placement => ({
            ...src, part: part.id, x: axis === 'x' ? start + off : src.x, z: axis === 'z' ? start + off : src.z,
            w: axis === 'x' ? len : width, d: axis === 'x' ? width : len, rot: (axis === 'x') === (part.w >= part.d) ? 0 : 90,
          });
          const first = a.x + a.z <= b.x + b.z ? a : b, second = first === a ? b : a;
          const n1 = mk(first, p1, 0, l1), n2 = mk(second, p2, l1, total - l1);
          // availability / stock checks
          const okPart = (p: Placement) => (p.source === 'owned' ? true : mode === 'owned' ? false : isAvailable(p.part, p.color));
          if (!okPart(n1) || !okPart(n2)) continue;
          const trial = ps.map((p) => (p === first ? n1 : p === second ? n2 : p));
          if (stock && (n1.source === 'owned' || n2.source === 'owned')) {
            const save = ps; ps = trial; const use = ownedUse(); ps = save;
            if ([...use].some(([k, n]) => n > (stock.get(k) ?? 0))) continue;
          }
          const s2 = detachedCount(trial);
          if (s2.count < state.count) { ps = trial; state = s2; improved = true; break outer; }
        }
      }
    }
    if (!improved) break;
  }
  return ps;
}

export const PARTS_LOOKUP = PART_BY_ID;
