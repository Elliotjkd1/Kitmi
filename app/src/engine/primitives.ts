import type { ColorId, Facing } from './types';
import { VoxelGrid } from './voxel';

/**
 * Reusable geometric primitives. Each writes voxels into a grid.
 * They are deliberately subject-agnostic so templates (and, later, an AI planner)
 * can compose them into previously unseen designs.
 */

export const FACING_VEC: Record<Facing, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

/** Axis-aligned box. hollow = 1-stud walls (top and bottom layers stay solid). */
export function box(g: VoxelGrid, x0: number, y0: number, z0: number, w: number, h: number, d: number,
  color: ColorId, feature: string, opts: { hollow?: boolean; openTop?: boolean } = {}) {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++)
      for (let z = z0; z < z0 + d; z++) {
        const edge = x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + d - 1;
        const capBottom = y === y0;
        const capTop = y === y0 + h - 1 && !opts.openTop;
        if (opts.hollow && !edge && !capBottom && !capTop && w > 2 && d > 2) continue;
        g.set(x, y, z, color, feature);
      }
}

/** Remove voxels in a box (windows, doors, gates). */
export function carve(g: VoxelGrid, x0: number, y0: number, z0: number, w: number, h: number, d: number) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) g.delete(x, y, z);
}

/** Fill a box region only where voxels already exist (e.g. glaze windows). */
export function paint(g: VoxelGrid, x0: number, y0: number, z0: number, w: number, h: number, d: number, color: ColorId, feature: string) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++)
    g.set(x, y, z, color, feature);
}

/** Vertical cylinder approximated by stud cells; hollow keeps a 1-stud ring. */
export function cylinder(g: VoxelGrid, cx: number, y0: number, cz: number, r: number, h: number,
  color: ColorId, feature: string, opts: { hollow?: boolean; open?: 'top' | 'both' } = {}) {
  const cells = disc(r);
  const ring = ringOf(cells);
  for (let y = y0; y < y0 + h; y++)
    for (const [dx, dz] of cells) {
      const isRing = ring.has(`${dx},${dz}`);
      if (opts.hollow && !isRing && y !== y0 && y !== y0 + h - 1) continue;
      // open vessels: no lid (open 'top' keeps a floor; 'both' is a bare ring, e.g. a rim or a tube)
      if (opts.open && !isRing && (opts.open === 'both' || y !== y0)) continue;
      g.set(cx + dx, y, cz + dz, color, feature);
    }
}

/** Integer disc offsets centred on (0,0) — r is in studs; r=1.5 gives a 3x3 plus shape etc. */
export function disc(r: number): [number, number][] {
  const out: [number, number][] = [];
  const R = Math.ceil(r);
  for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) if (dx * dx + dz * dz <= r * r + 0.01) out.push([dx, dz]);
  return out;
}

function ringOf(cells: [number, number][]) {
  const set = new Set(cells.map(([a, b]) => `${a},${b}`));
  const ring = new Set<string>();
  for (const [a, b] of cells)
    if (!set.has(`${a + 1},${b}`) || !set.has(`${a - 1},${b}`) || !set.has(`${a},${b + 1}`) || !set.has(`${a},${b - 1}`)) ring.add(`${a},${b}`);
  return ring;
}

/** Outward facing for a perimeter cell of a footprint set. */
function outwardFacing(set: Set<string>, x: number, z: number, preferAxis: 'x' | 'z' | 'any' = 'any'): Facing | undefined {
  const opts: Facing[] = [];
  if (!set.has(`${x},${z - 1}`)) opts.push('N');
  if (!set.has(`${x},${z + 1}`)) opts.push('S');
  if (!set.has(`${x + 1},${z}`)) opts.push('E');
  if (!set.has(`${x - 1},${z}`)) opts.push('W');
  if (!opts.length) return undefined;
  // a slope needs an inward neighbour to pair with; prefer facings that have one
  const paired = opts.filter((f) => set.has(`${x - FACING_VEC[f][0]},${z - FACING_VEC[f][1]}`));
  if (paired.length && preferAxis === 'any') return paired[0];
  if (preferAxis === 'z') return opts.find((f) => f === 'N' || f === 'S');
  if (preferAxis === 'x') return opts.find((f) => f === 'E' || f === 'W') ?? opts[0];
  return opts[0];
}

/**
 * Stepped roof over a footprint: each layer shrinks by one stud; perimeter cells become
 * slope cells facing outward (decomposed later into real 45° slope parts).
 * style 'hip' shrinks on all sides, 'gable' only along z (ridge runs along x), 'cone' for round footprints.
 */
export function roof(g: VoxelGrid, footprint: [number, number][], y0: number, color: ColorId, feature: string,
  style: 'hip' | 'gable' | 'gable-z' | 'cone' = 'hip', maxLayers = 99) {
  let layer = new Set(footprint.map(([x, z]) => `${x},${z}`));
  let y = y0;
  while (layer.size && y - y0 < maxLayers) {
    const cells = [...layer].map((k) => k.split(',').map(Number) as [number, number]);
    for (const [x, z] of cells) {
      const facing = outwardFacing(layer, x, z, style === 'gable' ? 'z' : style === 'gable-z' ? 'x' : 'any');
      if (facing) g.set(x, y, z, color, feature, 'slope', facing);
      else g.set(x, y, z, color, feature);
    }
    // shrink
    const next = new Set<string>();
    for (const [x, z] of cells) {
      const keep = style === 'gable'
        ? layer.has(`${x},${z - 1}`) && layer.has(`${x},${z + 1}`)
        : style === 'gable-z'
        ? layer.has(`${x - 1},${z}`) && layer.has(`${x + 1},${z}`)
        : layer.has(`${x},${z - 1}`) && layer.has(`${x},${z + 1}`) && layer.has(`${x - 1},${z}`) && layer.has(`${x + 1},${z}`);
      if (keep) next.add(`${x},${z}`);
    }
    layer = next;
    y++;
  }
  return y; // first free layer above roof
}

/** Rectangular footprint helper. */
export function rect(x0: number, z0: number, w: number, d: number): [number, number][] {
  const out: [number, number][] = [];
  for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) out.push([x, z]);
  return out;
}

/** Crenellations along the perimeter of a rectangle (alternating merlons). */
export function battlements(g: VoxelGrid, x0: number, y: number, z0: number, w: number, d: number, color: ColorId, feature: string) {
  let i = 0;
  const perim: [number, number][] = [];
  for (let x = x0; x < x0 + w; x++) perim.push([x, z0]);
  for (let z = z0 + 1; z < z0 + d; z++) perim.push([x0 + w - 1, z]);
  for (let x = x0 + w - 2; x >= x0; x--) perim.push([x, z0 + d - 1]);
  for (let z = z0 + d - 2; z > z0; z--) perim.push([x0, z]);
  for (const [x, z] of perim) { if (i % 2 === 0) g.set(x, y, z, color, feature); i++; }
}

/** Half ellipsoid dome (shells, cockpits). Radii in studs (x,z) and layers (y). */
export function dome(g: VoxelGrid, cx: number, y0: number, cz: number, rx: number, rz: number, ry: number, color: ColorId, feature: string) {
  // centre may be fractional (e.g. 3.5) so even-width domes are symmetric; cells are integers.
  for (let y = 0; y < ry; y++) {
    const t = (y + 0.5) / ry;
    const s = Math.sqrt(Math.max(0, 1 - t * t));
    const ax = Math.max(0.5, rx * s), az = Math.max(0.5, rz * s);
    let placed = false;
    for (let x = Math.floor(cx - ax); x <= Math.ceil(cx + ax); x++)
      for (let z = Math.floor(cz - az); z <= Math.ceil(cz + az); z++)
        if (((x - cx) / ax) ** 2 + ((z - cz) / az) ** 2 <= 1.0) { g.set(x, y0 + y, z, color, feature); placed = true; }
    if (!placed) g.set(Math.round(cx), y0 + y, Math.round(cz), color, feature);
  }
}

/** Wheel: a vertical disc lying in the y/z plane (axle along x), 1 stud thick. */
export function wheel(g: VoxelGrid, x: number, cy: number, cz: number, r: number, color: ColorId, feature: string) {
  const ry = r / 1.2; // layers are 1.2 studs tall
  for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++)
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++)
      if ((dz / r) ** 2 + (dy / ry) ** 2 <= 1.0 && cy + dy >= 0) g.set(x, cy + dy, cz + dz, color, feature);
}

/**
 * Ground plinth on layer 0 under everything standing on layer 1, following the footprint dilated by `pad`.
 * A footprint-shaped base (instead of a rectangle) keeps every base brick within reach of something built on it.
 */
export function plinth(g: VoxelGrid, color: ColorId, feature = 'base', pad = 0, layer = 0) {
  const fp = new Set<string>();
  for (const [x, y, z] of g.entries()) if (y === layer + 1) fp.add(`${x},${z}`);
  const out = new Set<string>();
  for (const k of fp) {
    const [x, z] = k.split(',').map(Number);
    // orthogonal (Manhattan) dilation: every margin cell touches an anchored cell edge-on, so a 1x2 can always reach it
    for (let dx = -pad; dx <= pad; dx++) for (let dz = -pad; dz <= pad; dz++) if (Math.abs(dx) + Math.abs(dz) <= pad) out.add(`${x + dx},${z + dz}`);
  }
  // fill notches and holes (row and column spans): a base with 1-stud necks splits into pieces that only touch side by side
  for (let pass = 0; pass < 2; pass++) {
    const rows = new Map<number, [number, number]>(), cols = new Map<number, [number, number]>();
    for (const k of out) {
      const [x, z] = k.split(',').map(Number);
      const r = rows.get(z); rows.set(z, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x]);
      const c = cols.get(x); cols.set(x, c ? [Math.min(c[0], z), Math.max(c[1], z)] : [z, z]);
    }
    for (const [z, [a, b]] of rows) for (let x = a; x <= b; x++) out.add(`${x},${z}`);
    for (const [x, [a, b]] of cols) for (let z = a; z <= b; z++) out.add(`${x},${z}`);
  }
  for (const k of out) { const [x, z] = k.split(',').map(Number); g.set(x, layer, z, color, feature); }
}

/** Lightweight deterministic PRNG (mulberry32) for reproducible variation. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
