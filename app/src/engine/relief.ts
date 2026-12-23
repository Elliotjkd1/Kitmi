import { PARTS, isAvailable } from './catalog';
import { turnPoint } from './turn';
import type { ColorId, Facing, PartId } from './types';

/**
 * Flat pictures: crests, emblems, signs, portraits. Shapes are drawn as outlines seen from above and stacked in plate
 * layers. Whole studs become plates; along slanted and round edges real wedge and round-corner plates are fitted, so an
 * outline is a clean line and not a staircase.
 */

const N = 6; // sample points per stud along one side
type Pt = [number, number];
export interface ReliefShape { y: number; layers: number; color: ColorId; feature: string; op: number; outlines: Pt[][]; hole?: Pt[] }
export interface ReliefCell { x: number; y: number; z: number; color: ColorId; feature: string }
export interface ReliefPart { part: PartId; facing: Facing; x: number; y: number; z: number; w: number; d: number; color: ColorId; feature: string; op: number }
/** How closely the pieces follow the drawing: share of the drawn area that is wrong (0 = perfect). */
export interface ReliefResult { cells: ReliefCell[]; parts: ReliefPart[]; layers: number[]; mismatch: number }

export const circlePts = (x: number, z: number, r: number, n = 48): Pt[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), z + r * Math.sin((i / n) * 2 * Math.PI)]);

export function inside([x, z]: Pt, poly: Pt[]): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) r = !r;
  }
  return r;
}

interface Stamp { part: PartId; facing: Facing; w: number; d: number; mask: Uint8Array; grips: Pt[] }
let stamps: Stamp[] | null = null;
/** Every wedge and round corner, turned all four ways, as sample masks. */
function allStamps(): Stamp[] {
  if (stamps) return stamps;
  stamps = [];
  for (const p of PARTS) {
    if (p.look !== 'shape' || !p.outline || !p.studMask || p.hp !== 1) continue;
    for (const facing of ['S', 'E', 'N', 'W'] as Facing[]) {
      const turned = facing === 'E' || facing === 'W', w = turned ? p.d : p.w, d = turned ? p.w : p.d;
      const poly = p.outline.map((q) => turnPoint(q, p.w, p.d, facing));
      const mask = new Uint8Array(w * N * d * N);
      for (let i = 0; i < w * N; i++) for (let j = 0; j < d * N; j++) mask[j * w * N + i] = inside([(i + 0.5) / N, (j + 0.5) / N], poly) ? 1 : 0;
      const grips = p.studMask.map(([i, j]): Pt => { const [a, b] = turnPoint([i + 0.5, j + 0.5], p.w, p.d, facing); return [Math.floor(a), Math.floor(b)]; });
      stamps.push({ part: p.id, facing, w, d, mask, grips });
    }
  }
  return stamps;
}

/**
 * @param wedges false: whole studs only (when building from owned bricks, which seldom include wedges)
 * @param span   coordinates run from -span to span
 */
export function buildRelief(shapes: ReliefShape[], wedges = true, span = 64): ReliefResult {
  const out: ReliefResult = { cells: [], parts: [], layers: [], mismatch: 0 };
  if (!shapes.length) return out;
  const pts = shapes.flatMap((s) => s.outlines.flat());
  const lo = (k: 0 | 1) => Math.max(-span, Math.floor(Math.min(...pts.map((p) => p[k])))), hi = (k: 0 | 1) => Math.min(span, Math.ceil(Math.max(...pts.map((p) => p[k]))));
  const x0 = lo(0), z0 = lo(1), W = Math.max(1, hi(0) - x0), D = Math.max(1, hi(1) - z0), SW = W * N;
  const covers = (s: ReliefShape, p: Pt) => s.outlines.some((o) => inside(p, o)) && !(s.hole && inside(p, s.hole));
  const layers = [...new Set(shapes.flatMap((s) => Array.from({ length: s.layers }, (_, i) => s.y + i)))].sort((a, b) => a - b);
  // a shape that reaches past the one below gets hidden backing under it, layer by layer, so its tips have something to hold
  const covered = layers.map((y) => {
    const here = shapes.filter((s) => y >= s.y && y < s.y + s.layers), c = new Uint8Array(W * D);
    for (let q = 0; q < W * D; q++) { let n = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (here.some((s) => covers(s, [x0 + (q % W) + (i + 0.5) / 3, z0 + Math.floor(q / W) + (j + 0.5) / 3]))) n++; c[q] = n >= 5 ? 1 : 0; }
    return c;
  });
  const prop = layers.map(() => new Uint8Array(W * D));
  for (let l = layers.length - 1; l > 0; l--) if (layers[l] === layers[l - 1] + 1) for (let q = 0; q < W * D; q++) if ((covered[l][q] || prop[l][q]) && !covered[l - 1][q]) prop[l - 1][q] = 1;
  let under = new Set<string>(); // studs of the layer below that belong to a shape continuing up here
  let below: Uint8Array | null = null, drawn = 0, wrong = 0;
  for (const [l, y] of layers.entries()) {
    const here = shapes.filter((s) => y >= s.y && y < s.y + s.layers);
    // which shape owns each sample point (later shapes win); -1 = nothing
    const own = new Int16Array(SW * D * N).fill(-1);
    here.forEach((s, k) => {
      const sx = s.outlines.flat().map((p) => p[0]), sz = s.outlines.flat().map((p) => p[1]);
      const a = Math.max(0, Math.floor((Math.min(...sx) - x0) * N)), b = Math.min(SW, Math.ceil((Math.max(...sx) - x0) * N)), c = Math.max(0, Math.floor((Math.min(...sz) - z0) * N)), e = Math.min(D * N, Math.ceil((Math.max(...sz) - z0) * N));
      for (let j = c; j < e; j++) for (let i = a; i < b; i++) if (covers(s, [x0 + (i + 0.5) / N, z0 + (j + 0.5) / N])) own[j * SW + i] = k;
    });
    const colorAt = (i: number, j: number) => { const k = own[j * SW + i]; return k < 0 ? -1 : here[k].color; };
    // whole studs: the colour that covers most of the stud. A layer that continues upward stays inside its outline, so
    // the edge pieces of the layer above have full studs to hold on to
    const cell = new Int16Array(W * D).fill(-1), full = new Uint8Array(W * D), cost = new Uint16Array(W * D), edge = new Uint8Array(W * D);
    for (let cz = 0; cz < D; cz++) for (let cx = 0; cx < W; cx++) {
      const n = new Map<number, number>(); let any = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = own[(cz * N + j) * SW + cx * N + i]; if (k >= 0) { any++; n.set(k, (n.get(k) ?? 0) + 1); } }
      const q = cz * W + cx, best = [...n].sort((a, b) => b[1] - a[1])[0];
      full[q] = any;
      const under = best && y < here[best[0]].y + here[best[0]].layers - 1;
      // (a partly covered stud with nothing under it would hang in the air: that is a wedge's job)
      if (best && any >= (under || (below && !below[q]) ? N * N * 0.92 : N * N * 0.5)) cell[q] = best[0];
      edge[q] = n.size > 1 || (any > 0 && any < N * N) ? 1 : 0;
      let bad = 0; const shown = cell[q] < 0 ? -1 : here[cell[q]].color;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (colorAt(cx * N + i, cz * N + j) !== shown) bad++;
      cost[q] = under ? 0 : bad;
      if (!under) drawn += any;
    }
    const taken = new Uint8Array(W * D), used: ReliefPart[] = [];
    for (let q = 0; q < W * D; q++) if (prop[l][q] && cell[q] < 0) { cell[q] = 0; cost[q] = 0; taken[q] = 1; }
    if (wedges) {
      const cands: { gain: number; s: Stamp; cx: number; cz: number; k: number }[] = [];
      for (const s of allStamps()) for (let cz = 0; cz + s.d <= D; cz++) for (let cx = 0; cx + s.w <= W; cx++) {
        let base = 0, edges = 0;
        for (let j = 0; j < s.d; j++) for (let i = 0; i < s.w; i++) { const q = (cz + j) * W + cx + i; base += cost[q]; edges += edge[q]; }
        if (!edges || base < 9) continue;
        const [gx, gz] = s.grips[0], k = cell[(cz + gz) * W + cx + gx];
        if (k < 0 || y < here[k].y + here[k].layers - 1) continue;
        // it must hold on: studs under it, and at least two of them when it has that many grips
        if (below) { let on = 0; for (const [i, j] of s.grips) on += below[(cz + j) * W + cx + i]; if (on < Math.min(2, s.grips.length)) continue; }
        const want = here[k].color;
        if (!isAvailable(s.part, want)) continue;
        let bad = 0;
        const sw = s.w * N;
        for (let j = 0; j < s.d * N && bad < base; j++) for (let i = 0; i < sw; i++) if (colorAt(cx * N + i, cz * N + j) !== (s.mask[j * sw + i] ? want : -1)) bad++;
        const gain = base - bad;
        if (gain >= 7) cands.push({ gain: gain + s.w * s.d * 0.4, s, cx, cz, k }); // among equals the longer wedge gives the cleaner line
      }
      // equal fits are taken from the centre line outward, so the two halves of a symmetrical figure come out alike
      const off = (c: { s: Stamp; cx: number }) => Math.abs(c.cx + c.s.w / 2 - W / 2);
      cands.sort((a, b) => b.gain - a.gain || off(a) - off(b) || a.cz - b.cz);
      for (const c of cands) {
        let free = true;
        for (let j = 0; j < c.s.d && free; j++) for (let i = 0; i < c.s.w; i++) if (taken[(c.cz + j) * W + c.cx + i]) { free = false; break; }
        if (!free) continue;
        for (let j = 0; j < c.s.d; j++) for (let i = 0; i < c.s.w; i++) { const q = (c.cz + j) * W + c.cx + i; taken[q] = 1; cost[q] = 0; cell[q] = -1; }
        const sw = c.s.w * N; let bad = 0;
        for (let j = 0; j < c.s.d * N; j++) for (let i = 0; i < sw; i++) if (colorAt(c.cx * N + i, c.cz * N + j) !== (c.s.mask[j * sw + i] ? here[c.k].color : -1)) bad++;
        wrong += bad;
        used.push({ part: c.s.part, facing: c.s.facing, x: x0 + c.cx, y, z: z0 + c.cz, w: c.s.w, d: c.s.d, color: here[c.k].color, feature: here[c.k].feature, op: here[c.k].op });
      }
    }
    const solid = new Uint8Array(W * D);
    for (let q = 0; q < W * D; q++) { wrong += cost[q]; if (cell[q] >= 0) { solid[q] = 1; const s = here[cell[q]]; out.cells.push({ x: x0 + (q % W), y, z: z0 + Math.floor(q / W), color: s.color, feature: s.feature }); } }
    for (const p of used) {
      const st = allStamps().find((s) => s.part === p.part && s.facing === p.facing)!;
      for (const [i, j] of st.grips) solid[(p.z - z0 + j) * W + p.x - x0 + i] = 1; // its studs carry the layer above
    }
    // the hidden rim of the layer below: studs that nothing up here holds would only come loose
    if (below) out.cells = out.cells.filter((c) => c.y !== y - 1 || !under.has(`${c.x},${c.z}`) || solid[(c.z - z0) * W + c.x - x0]);
    under = new Set(); for (let q = 0; q < W * D; q++) if (cell[q] >= 0 && y < here[cell[q]].y + here[cell[q]].layers - 1) under.add(`${x0 + (q % W)},${z0 + Math.floor(q / W)}`);
    out.parts.push(...used); out.layers.push(y);
    below = solid;
  }
  out.mismatch = drawn ? wrong / drawn : 0;
  return out;
}
