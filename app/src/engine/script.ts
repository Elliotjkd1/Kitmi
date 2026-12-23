import type { BuildOp, BuildScript, ColorId, Facing, PartId } from './types';
import { COLORS, COLOR_WORDS, DETAIL_PARTS, PART_BY_ID } from './catalog';
import { carve, cylinder, dome, plinth, rect, roof } from './primitives';
import { VoxelGrid } from './voxel';
import { buildRelief, circlePts, type ReliefShape } from './relief';

/**
 * Turns an AI-written BuildScript into voxels. The script is untrusted: every number is clamped, unknown
 * colours and ops are reported, and the total size is capped. Cells that float in mid-air (not connected to
 * the ground through other cells) are removed and reported, so the designer can be told to add support.
 */

export const LIMITS = { span: 64, height: 60, ops: 400, cells: 60_000 };

export interface ScriptIssue { op: number; label: string; message: string }
/** A real special part placed whole (window, door, flower...). Its cells in the grid are 'detail'/'reserved'. */
export interface Detail { part: PartId; color: ColorId; color2?: ColorId; facing: Facing; w: number; d: number; layers: number; feature: string; op: number }
export interface ScriptBuild { grid: VoxelGrid; issues: ScriptIssue[]; floating: { cells: number; near: string[] }; details: Detail[]; relief?: { mismatch: number } }

export function colorByName(name: string): ColorId | undefined {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return undefined;
  return COLORS.find((c) => c.name.toLowerCase() === n)?.id ?? COLOR_WORDS.find(([w]) => w === n)?.[1]
    ?? COLORS.find((c) => c.name.toLowerCase().includes(n))?.id;
}

const int = (v: unknown, lo: number, hi: number, dflt = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
const num = (v: unknown, lo: number, hi: number, dflt = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

/** @param wedges fit wedge plates along the edges of flat pictures (off when only owned bricks may be used) */
export function buildScript(script: BuildScript, wedges = true): ScriptBuild {
  const g = new VoxelGrid();
  const issues: ScriptIssue[] = [];
  const S = LIMITS.span, H = LIMITS.height;
  const ops = Array.isArray(script?.ops) ? script.ops.slice(0, LIMITS.ops) : [];
  if ((script?.ops?.length ?? 0) > LIMITS.ops) issues.push({ op: LIMITS.ops, label: '', message: `Only the first ${LIMITS.ops} operations were used.` });
  let base: { color: ColorId; pad: number } | null = null;
  const hasBase = ops.some((o) => o?.op === 'base');
  const details: Detail[] = [], dropped = new Set<number>();
  const shapes: ReliefShape[] = [], later: (() => void)[] = []; // flat pictures are worked out together, then special parts go on top
  const isDetailCell = (k: string) => { const c = g.cells.get(k); return c?.kind === 'detail' || c?.kind === 'reserved'; };

  // drawn outlines only make sense when the whole design is a flat picture
  const flat = isFlatPicture(script);
  const apply = (raw: BuildOp, i: number) => {
    const o = raw ?? ({} as BuildOp);
    const label = String(o.label ?? '').slice(0, 40) || `${o.op} ${i + 1}`;
    const feature = label.replace(/[^\w -]/g, '').trim().toLowerCase() || `op${i + 1}`;
    const needsColor = o.op !== 'cut';
    const color = needsColor ? colorByName(o.color) : 0;
    if (needsColor && color === undefined) { issues.push({ op: i, label, message: `unknown colour "${o.color}"; operation skipped` }); return; }
    const color2 = o.color2 ? colorByName(o.color2) : undefined;
    if (o.color2 && color2 === undefined) issues.push({ op: i, label, message: `unknown second colour "${o.color2}"; ignored` });
    const before = new Map(g.cells); // to find the cells this op created or changed
    const x = int(o.x, -S, S), y = int(o.y, 0, H), z = int(o.z, -S, S);
    const w = int(o.w, 1, S, 1), h = int(o.h, 1, H, 1), d = int(o.d, 1, S, 1);
    switch (o.op) {
      case 'box': hollowBox(g, x, y, z, w, h, d, color!, feature, !!o.hollow, !hasBase); break;
      case 'paint': // recolour existing cells only (never creates floating cells; special parts keep their colours)
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) for (let zz = z; zz < z + d; zz++) {
          const c = g.get(xx, yy, zz);
          if (c && c.kind !== 'detail' && c.kind !== 'reserved') g.cells.set(VoxelGrid.key(xx, yy, zz), { ...c, color: color!, feature });
        }
        break;
      case 'part': {
        const spec = DETAIL_PARTS[String(o.part ?? '').toLowerCase()];
        if (!spec) { issues.push({ op: i, label, message: `unknown part "${o.part}"; use one of ${Object.keys(DETAIL_PARTS).join(', ')}` }); break; }
        const def = PART_BY_ID[spec.id];
        const facing: Facing = (['N', 'E', 'S', 'W'] as const).find((f) => f === String(o.style ?? '').toUpperCase()) ?? 'S';
        const along = facing === 'N' || facing === 'S';
        const pw = along ? def.w : def.d, pd = along ? def.d : def.w;
        const layers = def.kind === 'detail' ? Math.max(1, Math.ceil((def.hp ?? 3) / 3)) : 1;
        // the part replaces whatever was there (cuts its own opening in a wall); refuse to overlap another special part
        let clash = false;
        for (let yy = y; yy < y + layers; yy++) for (let xx = x; xx < x + pw; xx++) for (let zz = z; zz < z + pd; zz++) if (isDetailCell(VoxelGrid.key(xx, yy, zz))) clash = true;
        if (clash) { issues.push({ op: i, label, message: 'overlaps another special part; skipped' }); break; }
        const idx = details.length;
        details.push({ part: spec.id, color: color!, color2, facing, w: pw, d: pd, layers, feature, op: i });
        for (let yy = y; yy < y + layers; yy++) for (let xx = x; xx < x + pw; xx++) for (let zz = z; zz < z + pd; zz++)
          g.cells.set(VoxelGrid.key(xx, yy, zz), { color: color!, feature, kind: xx === x && yy === y && zz === z ? 'detail' : 'reserved', detail: idx });
        break;
      }
      case 'relief': {
        if (!flat) { issues.push({ op: i, label, message: 'relief only draws flat pictures that lie on the table (plan.kind "emblem"); build this with boxes, slopes and special parts instead; skipped' }); break; }
        const shape = reliefShape(o, y, Math.min(h, 6), color!, feature, i);
        if (shape) shapes.push(shape); else issues.push({ op: i, label, message: 'a relief needs at least three points (x1, z1, x2, z2, ...) or a radius r; skipped' });
        break;
      }
      case 'cut': carve(g, x, y, z, w, h, d); break;
      case 'wall': {
        // 1-stud-thick wall along a straight line (rasterised), h layers tall
        const x2 = int(o.x2, -S, S), z2 = int(o.z2, -S, S);
        const n = Math.max(Math.abs(x2 - x), Math.abs(z2 - z));
        for (let k = 0; k <= n; k++) {
          const cx = Math.round(x + ((x2 - x) * k) / Math.max(1, n)), cz = Math.round(z + ((z2 - z) * k) / Math.max(1, n));
          for (let yy = y; yy < y + h; yy++) g.set(cx, yy, cz, color!, feature);
        }
        break;
      }
      case 'cylinder': {
        const st = String(o.style ?? '').toLowerCase();
        cylinder(g, x, y, z, num(o.r, 0.5, S / 2, 1), h, color!, feature, { hollow: !!o.hollow, open: st === 'vessel' || st === 'cup' ? 'top' : st === 'ring' || st === 'open' ? 'both' : undefined });
        break;
      }
      case 'dome': { const r = num(o.r, 0.5, S / 2, 2); dome(g, x, y, z, r, r, Math.max(1, h), color!, feature); break; }
      case 'roof': {
        const st = String(o.style ?? '').toLowerCase();
        if (st === 'flat') { hollowBox(g, x, y, z, w, 1, d, color!, feature, false); break; }
        const style = st === 'gable_z' || st === 'gable-z' ? 'gable-z' : st === 'gable_x' || st === 'gable-x' || st === 'gable' ? 'gable' : 'hip';
        const before = new Set(g.cells.keys());
        roof(g, rect(x, z, w, d), y, color!, feature, style, h > 1 ? h : 99);
        if (o.hollow) hollowRoof(g, before, x, z, w, d, style);
        break;
      }
      case 'base': base = { color: color!, pad: int(o.w, 0, 4, 1) }; break;
      default: issues.push({ op: i, label, message: `unknown operation "${o.op}"; skipped` });
    }
    // second colour (applied to whole bricks after decomposition, so it never weakens the structure) and masonry texture
    if (o.op !== 'part' && o.op !== 'cut' && o.op !== 'base' && o.op !== 'paint') {
      const masonry = String(o.style ?? '').toLowerCase() === 'masonry';
      for (const [k, c] of g.cells) {
        if (before.get(k) === c || c.kind === 'detail' || c.kind === 'reserved') continue;
        if (color2 !== undefined) c.mix = color2;
        if (masonry) c.texture = 'masonry';
      }
    }
    if (g.size > LIMITS.cells) { issues.push({ op: i, label, message: 'model too large; later operations ignored' }); ops.length = i + 1; }
  };
  ops.forEach((o, i) => { if (flat && o?.op === 'part') later.push(() => apply(o, i)); else apply(o, i); });
  const relief = flat ? buildRelief(shapes, wedges, S) : undefined;
  if (relief) {
    for (const c of relief.cells) g.set(c.x, c.y, c.z, c.color, c.feature);
    for (const y of relief.layers) g.plates.add(y);
    for (const p of relief.parts) {
      const idx = details.length;
      details.push({ part: p.part, color: p.color, facing: p.facing, w: p.w, d: p.d, layers: 1, feature: p.feature, op: p.op });
      for (let xx = p.x; xx < p.x + p.w; xx++) for (let zz = p.z; zz < p.z + p.d; zz++) g.cells.set(VoxelGrid.key(xx, p.y, zz), { color: p.color, feature: p.feature, kind: xx === p.x && zz === p.z ? 'detail' : 'reserved', detail: idx });
    }
    later.forEach((f) => f());
  }

  // inside plate layers a part taller than one plate has no room for anything on top of it
  if (flat) details.forEach((dt, idx) => {
    if ((PART_BY_ID[dt.part].hp ?? 3) === 1) return;
    const own = [...g.entries()].filter(([, , , c]) => c.detail === idx);
    if (!own.some(([x, y, z]) => { const c = g.get(x, y + 1, z); return c && c.detail !== idx; })) return;
    for (const [x, y, z] of own) g.delete(x, y, z);
    dropped.add(idx);
    issues.push({ op: dt.op, label: dt.feature, message: 'this part is taller than one plate, so nothing can lie over it; put it on the top layer. Removed' });
  });

  // display base: everything moves up one layer and a footprint-shaped base goes underneath
  // two staggered plate layers, as real display bases use, so every base plate interlocks with its neighbours
  if (base) {
    const b = base as { color: ColorId; pad: number };
    const shifted = new VoxelGrid();
    shifted.merge(g, 0, 2, 0);
    plinth(shifted, b.color, 'base', b.pad, 1);
    plinth(shifted, b.color, 'base', 0, 0);
    g.cells = shifted.cells; g.plates = shifted.plates;
  }
  g.normalize();
  // a special part whose cells were later overwritten or cut is dropped, with a note
  const intact = details.map((dt, idx) => [...g.cells.values()].filter((c) => c.detail === idx && (c.kind === 'detail' || c.kind === 'reserved')).length === dt.w * dt.d * dt.layers);
  for (const [k, c] of [...g.cells]) if ((c.kind === 'detail' || c.kind === 'reserved') && !intact[c.detail!]) g.cells.delete(k);
  intact.forEach((ok, idx) => { if (!ok && !dropped.has(idx)) issues.push({ op: details[idx].op, label: details[idx].feature, message: 'special part was overwritten or cut by a later operation; removed' }); });
  const floating = removeFloating(g);
  markBasePlates(g);
  return { grid: g, issues, floating, details, relief: relief && { mismatch: relief.mismatch } };
}

/** An emblem, or a script drawn with nothing but relief shapes (and small parts on top). */
export function isFlatPicture(script: BuildScript): boolean {
  const ops = (Array.isArray(script?.ops) ? script.ops : []).filter((o) => o && !['part', 'paint', 'cut', 'base'].includes(o.op));
  return ops.some((o) => o.op === 'relief') && (script.plan?.kind === 'emblem' || ops.every((o) => o.op === 'relief'));
}

/** An outline from untrusted numbers: a polygon, a disc or a ring, mirrored across x = x2 when asked. */
function reliefShape(o: BuildOp, y: number, layers: number, color: ColorId, feature: string, op: number): ReliefShape | null {
  const S = LIMITS.span, raw = (Array.isArray(o.points) ? o.points : []).slice(0, 160).map((v) => num(v, -S, S));
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) pts.push([raw[i], raw[i + 1]]);
  const r = num(o.r, 0, S / 2), cx = num(o.x, -S, S), cz = num(o.z, -S, S);
  const outline = pts.length >= 3 ? pts : r >= 0.5 ? circlePts(cx, cz, r) : null;
  if (!outline) return null;
  const hole = pts.length < 3 && o.hollow && r > 1.5 ? circlePts(cx, cz, r - Math.min(r - 0.5, Math.max(1, num(o.w, 1, S, 1)))) : undefined;
  const ax = num(o.x2, -S, S);
  const outlines = String(o.style ?? '').toLowerCase() === 'mirror' ? [outline, outline.map(([a, b]): [number, number] => [2 * ax - a, b])] : [outline];
  return { y, layers, color, feature, op, outlines, hole };
}

/**
 * Box; hollow = 1-stud walls with a solid floor and a two-layer ceiling. A single layer of small bricks spanning an
 * empty room cannot interlock, so the ceiling is doubled whenever the box is tall enough.
 */
function hollowBox(g: VoxelGrid, x0: number, y0: number, z0: number, w: number, h: number, d: number, color: ColorId, feature: string, hollow: boolean, bareGround = false) {
  const capTop = h >= 5 ? 2 : 1;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) {
    const edge = x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + d - 1;
    // a room standing on the ground needs no solid floor (a loose one-layer floor would not interlock)
    if (hollow && w > 2 && d > 2 && !edge && (y !== y0 || (y0 === 0 && bareGround)) && y < y0 + h - capTop) continue;
    g.set(x, y, z, color, feature);
  }
}

/**
 * Keep a roof's shell only: the sloped surface plus the cell behind it (so each course rests on the one below),
 * the gable end walls and the ridge. Cells that existed before the roof op are never touched.
 */
function hollowRoof(g: VoxelGrid, before: Set<string>, x0: number, z0: number, w: number, d: number, style: string) {
  const roofCells = [...g.entries()].filter(([x, y, z]) => !before.has(VoxelGrid.key(x, y, z)) && x >= x0 && x < x0 + w && z >= z0 && z < z0 + d);
  const byLayer = new Map<number, Set<string>>();
  for (const [x, y, z] of roofCells) { if (!byLayer.has(y)) byLayer.set(y, new Set()); byLayer.get(y)!.add(`${x},${z}`); }
  const top = Math.max(...byLayer.keys());
  for (const [x, y, z] of roofCells) {
    if (y === top) continue;
    const L = byLayer.get(y)!;
    const near = (dx: number, dz: number) => !L.has(`${x + dx},${z + dz}`) || !L.has(`${x + 2 * dx},${z + 2 * dz}`);
    const alongZ = style === 'gable' ? near(0, 1) || near(0, -1) : style === 'gable-z' ? near(1, 0) || near(-1, 0) : near(0, 1) || near(0, -1) || near(1, 0) || near(-1, 0);
    const gableEnd = style === 'gable' ? !L.has(`${x - 1},${z}`) || !L.has(`${x + 1},${z}`) : style === 'gable-z' ? !L.has(`${x},${z - 1}`) || !L.has(`${x},${z + 1}`) : false;
    if (!alongZ && !gableEnd) g.delete(x, y, z);
  }
}

/** Remove cells not connected to the ground (through face-adjacent cells). Returns what was removed. */
function removeFloating(g: VoxelGrid) {
  const seen = new Set<string>();
  const stack: [number, number, number][] = [];
  for (const [x, y, z] of g.entries()) if (y === 0) { seen.add(VoxelGrid.key(x, y, z)); stack.push([x, y, z]); }
  while (stack.length) {
    const [x, y, z] = stack.pop()!;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const k = VoxelGrid.key(x + dx, y + dy, z + dz);
      if (!seen.has(k) && g.cells.has(k)) { seen.add(k); stack.push([x + dx, y + dy, z + dz]); }
    }
  }
  const near = new Map<string, number>();
  let cells = 0;
  for (const [x, y, z, c] of [...g.entries()]) {
    if (seen.has(VoxelGrid.key(x, y, z))) continue;
    g.delete(x, y, z); cells++;
    near.set(c.feature, (near.get(c.feature) ?? 0) + 1);
  }
  return { cells, near: [...near].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => `${f} (${n} cells)`) };
}

/** Layers that hold nothing but the display base become plate layers: a thin base, as real display builds use. */
export function markBasePlates(g: VoxelGrid): VoxelGrid {
  const mixed = new Set<number>(), seen = new Set<number>();
  for (const [, y, , c] of g.entries()) { seen.add(y); if (c.feature !== 'base') mixed.add(y); }
  for (const y of seen) if (!mixed.has(y)) g.plates.add(y);
  return g;
}

