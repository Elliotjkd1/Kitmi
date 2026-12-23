import { BACKING_PLATES, PART_BY_ID, isAvailable } from './catalog';
import type { Placement } from './types';
import { components, connectionGraph, footprint, gripCells, studCells } from './validate';

const key = (x: number, z: number) => `${x},${z}`;

/**
 * Join the separate groups of a stacked-plate build: around the smallest group, lift the plain plates of one layer and lay
 * them again so that a plate reaches across the seam. A change is kept only when fewer groups remain. Owned pieces and
 * special parts are never moved.
 */
export function knit(placements: Placement[], maxTries = 90): Placement[] {
  let ps = placements, groups = components(connectionGraph(ps)), tries = 0, n = 0;
  const stuck = new Set<string>();
  while (groups.length > 1 && tries < maxTries) {
    groups.sort((a, b) => a.length - b.length);
    const small = groups.find((g) => !stuck.has(g[0]));
    if (!small) break;
    const mine = new Set(small);
    let better: { ps: Placement[]; groups: string[][] } | null = null;
    const layers = [...new Set(ps.filter((p) => mine.has(p.uid)).flatMap((p) => [p.y, p.y - 1, p.y + 1]))].filter((y) => y >= 0);
    for (const [reach, seed] of [[1, 0], [2, 0], [4, 0], [1, 1], [2, 2], [3, 3]]) for (const y of layers) {
      if (better || tries >= maxTries) break;
      tries++;
      const trial = relay(ps, mine, y, reach, seed, () => `k${++n}`);
      if (!trial) continue;
      const g = components(connectionGraph(trial));
      if (g.length < groups.length) better = { ps: trial, groups: g };
    }
    if (better) { ps = better.ps; groups = better.groups; stuck.clear(); } else stuck.add(small[0]);
  }
  return ps;
}

function relay(ps: Placement[], mine: Set<string>, y: number, reach: number, seed: number, uid: () => string): Placement[] | null {
  const plain = (p: Placement) => p.y === y && p.source !== 'owned' && PART_BY_ID[p.part].kind === 'plate';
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
  const free = new Map<string, Placement>();
  for (const p of lift) for (const [x, z] of footprint(p)) free.set(key(x, z), p);
  const join = new Map<number, number>(), root = (i: number): number => { let r = i; while (join.has(r)) r = join.get(r)!; return r; };
  const fresh: Placement[] = [];
  const shapes = BACKING_PLATES.flatMap((part) => (part.w === part.d ? [{ part, w: part.w, d: part.d, rot: 0 as const }] : [{ part, w: part.w, d: part.d, rot: 0 as const }, { part, w: part.d, d: part.w, rot: 90 as const }]));
  while (free.size) {
    let best: { x: number; z: number; s: (typeof shapes)[number]; src: Placement; score: number; ties: Set<number> } | null = null;
    for (const [k, src] of free) {
      const [x, z] = k.split(',').map(Number);
      for (const s of shapes) {
        if (best && s.w * s.d + 100 * 4 < best.score) continue;
        let ok = true; const ties = new Set<number>();
        for (let i = 0; i < s.w && ok; i++) for (let j = 0; j < s.d; j++) {
          const c = key(x + i, z + j);
          if (free.get(c)?.color !== src.color) { ok = false; break; }
          for (const m of [above, below]) { const l = m.get(c); if (l !== undefined) ties.add(root(l)); }
        }
        if (!ok || !isAvailable(s.part.id, src.color)) continue;
        const score = Math.max(0, ties.size - 1) * 100 + (ties.size ? 0 : -50) + s.w * s.d + noise();
        if (!best || score > best.score) best = { x, z, s, src, score, ties };
      }
    }
    if (!best) return null;
    const { x, z, s, src, ties } = best;
    fresh.push({ ...src, uid: uid(), part: s.part.id, x, z, w: s.w, d: s.d, rot: s.rot });
    const [first, ...others] = ties; for (const o of others) join.set(o, first);
    for (let i = 0; i < s.w; i++) for (let j = 0; j < s.d; j++) free.delete(key(x + i, z + j));
  }
  return [...rest, ...fresh];
}
