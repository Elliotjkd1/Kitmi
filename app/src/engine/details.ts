import type { ColorId, Facing, Placement } from './types';
import { PART_BY_ID, colorDistance, isAvailable } from './catalog';
import type { VoxelGrid } from './voxel';
import type { Detail } from './script';
import { stockKey, type Shortfall, type Stock } from './decompose';

/**
 * Special parts (windows, doors, fences, flowers, minifigures...) are placed whole from the script's "part" ops,
 * after the decomposer has filled the plain cells around them. Extra elements that complete a part (glass,
 * door, head, legs) are counted in the parts list through PartDef.extras.
 */

const ROT: Record<Facing, Placement['rot']> = { S: 0, E: 90, N: 180, W: 270 };

/** Nearest colour this part is actually made in (real part/colour combinations only). */
export function availableColor(part: string, want: ColorId): ColorId {
  if (isAvailable(part, want)) return want;
  const opts = [15, 0, 4, 1, 14, 2, 10, 25, 19, 28, 70, 71, 72, 320, 272, 322, 288, 27, 29, 47].filter((c) => isAvailable(part, c));
  return opts.reduce((best, c) => (colorDistance(want, c) < colorDistance(want, best) ? c : best), opts[0] ?? want);
}

/** Colour of each extra element. */
export function extraColor(p: Placement, role: 'glass' | 'second' | 'skin' | 'wheel' | 'tyre', extraPart: string): ColorId {
  const want = role === 'glass' ? 47 : role === 'skin' ? 14 : role === 'tyre' ? 0 : role === 'wheel' ? (p.color2 ?? 71) : (p.color2 ?? p.color);
  return availableColor(extraPart, want);
}

export function placeDetails(grid: VoxelGrid, details: Detail[], mode: 'market' | 'owned' | 'hybrid', stock: Stock | null, used: Map<string, number>) {
  const placements: Placement[] = [];
  const shortfalls: Shortfall[] = [];
  const substitutions = new Map<string, { from: ColorId; to: ColorId; count: number }>();
  const left = (k: string) => (stock?.get(k) ?? 0) - (used.get(k) ?? 0);
  let n = 0;
  for (const [x, y, z, c] of grid.entries()) {
    if (c.kind !== 'detail' || c.detail === undefined) continue;
    const dt = details[c.detail];
    if (!dt) continue;
    // every cell must still be there (a later step may have removed part of it)
    let whole = true;
    for (let yy = y; yy < y + dt.layers && whole; yy++) for (let xx = x; xx < x + dt.w && whole; xx++) for (let zz = z; zz < z + dt.d; zz++) {
      const cc = grid.get(xx, yy, zz);
      if (!cc || cc.detail !== c.detail) { whole = false; break; }
    }
    if (!whole) continue;
    const def = PART_BY_ID[dt.part];
    const color = availableColor(dt.part, dt.color);
    if (color !== dt.color) {
      const k = `${dt.color}>${color}`;
      const e = substitutions.get(k) ?? { from: dt.color, to: color, count: 0 };
      e.count++; substitutions.set(k, e);
    }
    const p: Placement = { uid: `d${++n}`, part: dt.part, color, color2: dt.color2, x, y, z, w: dt.w, d: dt.d, rot: ROT[dt.facing], facing: dt.facing, feature: dt.feature, step: 0, source: 'purchase' };
    // owned only when the part and all its extras are in the collection
    const need = [[dt.part, color, 1] as const, ...(def.extras ?? []).map((e) => [e.part, extraColor(p, e.color, e.part), e.qty] as const)];
    if (mode !== 'market' && stock && need.every(([pt, col, q]) => left(stockKey(pt, col)) >= q)) {
      for (const [pt, col, q] of need) used.set(stockKey(pt, col), (used.get(stockKey(pt, col)) ?? 0) + q);
      p.source = 'owned';
    } else if (mode === 'owned') {
      shortfalls.push({ color, cells: dt.w * dt.d * dt.layers, feature: dt.feature });
    }
    placements.push(p);
  }
  return { placements, shortfalls, substitutions: [...substitutions.values()] };
}

/** Deterministic 0..1 hash of a position (same model, same colours every time). */
const hash01 = (x: number, y: number, z: number) => { let h = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

/** Second colour: about a third of the bricks in a mixed area take it, whole, where the part exists in that colour. */
function mixColor(grid: VoxelGrid, p: Placement): Placement {
  if (p.source === 'owned') return p;
  const mix = grid.get(p.x, p.y, p.z)?.mix;
  if (mix === undefined || mix === p.color || !isAvailable(p.part, mix) || hash01(p.x, p.y, p.z) >= 0.35) return p;
  return { ...p, color: mix };
}

/**
 * Masonry texture: visible 1x2 bricks in masonry cells become masonry-profile bricks (98283); 1x4 and 1x3 bricks
 * there are split so the texture runs along the whole face. Only where the masonry brick exists in that colour.
 */
export function applyMasonry(grid: VoxelGrid, placements: Placement[]): Placement[] {
  const out: Placement[] = [];
  let n = 0;
  for (const p0 of placements) {
    const p = mixColor(grid, p0);
    const def = PART_BY_ID[p.part];
    const cells: [number, number][] = [];
    for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) cells.push([p.x + i, p.z + j]);
    const textured = def?.kind === 'brick' && (p.w === 1 || p.d === 1) && cells.every(([x, z]) => grid.get(x, p.y, z)?.texture === 'masonry') && isAvailable('98283', p.color);
    // a 2x2 brick in a masonry column becomes two masonry 1x2s, turned 90° on alternate layers so the column still interlocks
    if (def?.id === '3003' && cells.every(([x, z]) => grid.get(x, p.y, z)?.texture === 'masonry') && isAvailable('98283', p.color)) {
      const alongX = p.y % 2 === 0;
      for (let k = 0; k < 2; k++) out.push({ ...p, uid: `${p.uid}m${++n}`, part: '98283', x: alongX ? p.x : p.x + k, z: alongX ? p.z + k : p.z, w: alongX ? 2 : 1, d: alongX ? 1 : 2, rot: alongX ? 0 : 90 });
      continue;
    }
    if (!textured || def.w * def.d === 1) { out.push(p); continue; }
    const len = Math.max(p.w, p.d), alongX = p.w > 1;
    for (let k = 0; k < len; k += 2) {
      const piece = len - k >= 2 ? 2 : 1;
      out.push({ ...p, uid: `${p.uid}m${++n}`, part: piece === 2 ? '98283' : '3005', x: alongX ? p.x + k : p.x, z: alongX ? p.z : p.z + k, w: alongX ? piece : 1, d: alongX ? 1 : piece, rot: alongX ? 0 : 90 });
    }
  }
  return out;
}
