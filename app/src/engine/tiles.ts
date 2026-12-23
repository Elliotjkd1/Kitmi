import type { ColorId, InventoryMode, Placement } from './types';
import { PARTS, PART_BY_ID, isAvailable } from './catalog';
import { stockKey, type Stock } from './decompose';
import { footprint } from './validate';

/** Flat tiles, largest first. A tile is 1/3 of a brick tall and has no studs on top. */
const TILES = PARTS.filter((p) => p.kind === 'tile').sort((a, b) => b.w * b.d - a.w * a.d || b.w - a.w);

/** Features never tiled: display bases keep their studs (cheaper, and a base is where things get added later). */
const SKIP = /(^|:)(base|scene-base|stand)$|-mount$/;

/**
 * "Smooth tops" finish: cover every exposed flat top surface of rectangular bricks with tiles of the same colour.
 * Tiles sit on layer y+1 of the brick below (they are the topmost element of that column, so nothing rests on them).
 * Purely decorative: in owned mode a cell is only tiled if a suitable owned tile exists; otherwise it keeps its studs.
 */
export function tileCaps(placements: Placement[], mode: InventoryMode, stock: Stock | null, flatPicture = false): { tiles: Placement[]; skipped: number } {
  const remaining: Stock | null = stock ? new Map(stock) : null;
  if (remaining) for (const p of placements) if (p.source === 'owned') { const k = stockKey(p.part, p.color); remaining.set(k, (remaining.get(k) ?? 0) - 1); }
  const owned = (part: string, color: ColorId) => (remaining?.get(stockKey(part, color)) ?? 0) > 0;
  const usable = (part: string, color: ColorId) => (mode === 'owned' ? owned(part, color) : isAvailable(part, color) || (mode !== 'market' && owned(part, color)));

  const occupied = new Set<string>();
  for (const p of placements) for (const [x, z] of footprint(p)) occupied.add(`${x},${p.y},${z}`);
  // candidate cells: top-exposed cells of plain bricks, keyed by the layer the tile would occupy
  const cand = new Map<string, { color: ColorId; feature: string }>();
  for (const p of placements) {
    const kind = PART_BY_ID[p.part]?.kind;
    if (kind !== 'brick' && !(flatPicture && kind === 'plate') || SKIP.test(p.feature)) continue;
    // skip cells under an overhang (something one layer higher): a tile there would be wedged into the gap
    for (const [x, z] of footprint(p)) if (!occupied.has(`${x},${p.y + 1},${z}`) && !occupied.has(`${x},${p.y + 2},${z}`)) cand.set(`${x},${p.y + 1},${z}`, { color: p.color, feature: p.feature });
  }
  const tiles: Placement[] = [];
  let skipped = 0, n = 0;
  const cells = [...cand.keys()].map((k) => k.split(',').map(Number) as [number, number, number]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  for (const [x, y, z] of cells) {
    const c = cand.get(`${x},${y},${z}`);
    if (!c) continue; // already covered
    const fits = (w: number, d: number) => { for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (cand.get(`${x + i},${y},${z + j}`)?.color !== c.color) return false; return true; };
    let done = false;
    for (const t of TILES) {
      for (const [w, d, rot] of (t.w === t.d ? [[t.w, t.d, 0]] : [[t.w, t.d, 0], [t.d, t.w, 90]]) as [number, number, 0 | 90][]) {
        if (!fits(w, d) || !usable(t.id, c.color)) continue;
        let source: Placement['source'] = 'purchase';
        if (remaining && mode !== 'market' && owned(t.id, c.color)) { const k = stockKey(t.id, c.color); remaining.set(k, remaining.get(k)! - 1); source = 'owned'; }
        tiles.push({ uid: `t${++n}`, part: t.id, color: c.color, x, y, z, w, d, rot, feature: `${c.feature}-tile`, step: 0, source });
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) cand.delete(`${x + i},${y},${z + j}`);
        done = true; break;
      }
      if (done) break;
    }
    if (!done) { cand.delete(`${x},${y},${z}`); skipped++; }
  }
  return { tiles, skipped };
}
