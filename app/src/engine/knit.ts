import { BACKING_PLATES, PART_BY_ID, isAvailable } from './catalog';
import { stockKey, type Stock } from './decompose';
import type { InventoryMode, Placement } from './types';
import { components, connectionGraph, footprint, gripCells, studCells } from './validate';

const key = (x: number, z: number) => `${x},${z}`;

/**
 * Join the separate groups of a stacked-plate build: around the smallest group, lift the plain plates of one layer and lay
 * them again so that a plate reaches across the seam. A change is kept only when fewer groups remain. If a group is
 * held by nothing but an edge wedge, that wedge gives way to whole studs. Owned pieces are used first and never beyond the
 * stock.
 */
export function knit(placements: Placement[], mode: InventoryMode = 'market', stock: Stock | null = null): Placement[] {
  let n = 0;
  const uid = () => `k${++n}`, budget = { work: 60_000 }; // the same for every model of a size, so a design always builds alike
  let ps = pass(placements, mode, stock, uid, budget);
  for (let round = 0; round < 4; round++) {
    const groups = components(connectionGraph(ps));
    if (groups.length < 2) break;
    groups.sort((a, b) => b.length - a.length);
    const loose = new Set(groups.slice(1).flat());
    const wedge = (p: Placement) => { const d = PART_BY_ID[p.part]; return loose.has(p.uid) && p.source !== 'owned' && !!d.outline && !!d.studMask && d.hp === 1; };
    if (!ps.some(wedge)) break;
    ps = pass(ps.flatMap((p) => (wedge(p) ? gripCells(p).map(([x, z], i): Placement => ({ ...p, uid: `${uid()}s${i}`, part: '3024', x, z, w: 1, d: 1, rot: 0, facing: undefined, flat: undefined })) : [p])), mode, stock, uid, budget);
  }
  // last resort for thin shapes: lay a whole layer again
  return components(connectionGraph(ps)).length > 1 ? pass(ps, mode, stock, uid, budget, [[99, 0], [99, 1], [99, 2], [99, 3], [99, 4], [99, 5]]) : ps;
}

function pass(placements: Placement[], mode: InventoryMode, stock: Stock | null, uid: () => string, budget: { work: number }, ways = [[1, 0], [2, 0], [4, 0], [1, 1], [2, 2], [3, 3]]): Placement[] {
  let ps = placements, groups = components(connectionGraph(ps));
  const stuck = new Set<string>();
  while (groups.length > 1 && budget.work > 0) {
    groups.sort((a, b) => a.length - b.length);
    const small = groups.find((g) => !stuck.has(g[0]));
    if (!small) break;
    const mine = new Set(small);
    let better: { ps: Placement[]; groups: string[][] } | null = null;
    const layers = [...new Set(ps.filter((p) => mine.has(p.uid)).flatMap((p) => [p.y, p.y - 1, p.y + 1]))].filter((y) => y >= 0);
    for (const [reach, seed] of ways) for (const y of layers) {
      if (better || budget.work <= 0) break;
      budget.work -= ps.length;
      const trial = relay(ps, mine, y, reach, seed, mode, stock, uid, budget);
      if (!trial) continue;
      const g = components(connectionGraph(trial));
      if (g.length < groups.length) better = { ps: trial, groups: g };
    }
    if (better) { ps = better.ps; groups = better.groups; stuck.clear(); } else stuck.add(small[0]);
  }
  return ps;
}

function relay(ps: Placement[], mine: Set<string>, y: number, reach: number, seed: number, mode: InventoryMode, stock: Stock | null, uid: () => string, budget: { work: number }): Placement[] | null {
  const plain = (p: Placement) => p.y === y && (p.source !== 'owned' || !!stock) && PART_BY_ID[p.part].kind === 'plate';
  // the group's own area (in any layer), and the plates of this layer that lie in it or close to it
  const area = new Set(ps.filter((p) => mine.has(p.uid)).flatMap((p) => footprint(p).map(([x, z]) => key(x, z))));
  const near = (p: Placement) => footprint(p).some(([x, z]) => { for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) if (area.has(key(x + i, z + j))) return true; return false; });
  const lift = ps.filter((p) => plain(p) && near(p));
  if (lift.length < 2) return null;
  const gone = new Set(lift.map((p) => p.uid)), rest = ps.filter((p) => !gone.has(p.uid));
  // which group holds each stud above and below once those plates are out
  const label = new Map<string, number>();
  components(connectionGraph(rest)).forEach((g, i) => g.forEach((u) => label.set(u, i)));
  const above = new Map<string, number>(), below = new Map<string, number>();
  for (const p of rest) {
    if (p.y === y + 1) for (const [x, z] of gripCells(p)) above.set(key(x, z), label.get(p.uid)!);
    if (p.y === y - 1) for (const [x, z] of studCells(p)) below.set(key(x, z), label.get(p.uid)!);
  }
  // later attempts vary which plate goes where, always the same way for the same model
  let r = seed * 7919 + 1;
  const noise = () => (seed ? ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648) * 6 : 0);
  const left = new Map(stock ?? []);
  for (const p of rest) if (p.source === 'owned') left.set(stockKey(p.part, p.color), (left.get(stockKey(p.part, p.color)) ?? 0) - 1);
  const mineLeft = (part: string, color: number) => mode !== 'market' && (left.get(stockKey(part, color)) ?? 0) > 0;
  const free = new Map<string, Placement>();
  for (const p of lift) for (const [x, z] of footprint(p)) free.set(key(x, z), p);
  const join = new Map<number, number>(), root = (i: number): number => { let r = i; while (join.has(r)) r = join.get(r)!; return r; };
  const fresh: Placement[] = [];
  const shapes = BACKING_PLATES.flatMap((part) => (part.w === part.d ? [{ part, w: part.w, d: part.d, rot: 0 as const }] : [{ part, w: part.w, d: part.d, rot: 0 as const }, { part, w: part.d, d: part.w, rot: 90 as const }]));
  while (free.size) {
    budget.work -= free.size;
    let best: { x: number; z: number; s: (typeof shapes)[number]; src: Placement; score: number; ties: Set<number>; own: boolean } | null = null;
    for (const [k, src] of free) {
      const [x, z] = k.split(',').map(Number);
      for (const s of shapes) {
        if (best && s.w * s.d + 500 < best.score) continue;
        let ok = true; const ties = new Set<number>();
        for (let i = 0; i < s.w && ok; i++) for (let j = 0; j < s.d; j++) {
          const c = key(x + i, z + j);
          if (free.get(c)?.color !== src.color) { ok = false; break; }
          for (const m of [above, below]) { const l = m.get(c); if (l !== undefined) ties.add(root(l)); }
        }
        if (!ok) continue;
        const own = mineLeft(s.part.id, src.color);
        if (!own && (mode === 'owned' || !isAvailable(s.part.id, src.color))) continue;
        const score = Math.max(0, ties.size - 1) * 100 + (ties.size ? 0 : -50) + (own ? 90 : 0) + s.w * s.d + noise();
        if (!best || score > best.score) best = { x, z, s, src, score, ties, own };
      }
    }
    if (!best) return null;
    const { x, z, s, src, ties, own } = best;
    if (own) left.set(stockKey(s.part.id, src.color), left.get(stockKey(s.part.id, src.color))! - 1);
    fresh.push({ ...src, uid: uid(), part: s.part.id, x, z, w: s.w, d: s.d, rot: s.rot, source: own ? 'owned' : 'purchase' });
    const [first, ...others] = ties; for (const o of others) join.set(o, first);
    for (let i = 0; i < s.w; i++) for (let j = 0; j < s.d; j++) free.delete(key(x + i, z + j));
  }
  return [...rest, ...fresh];
}
