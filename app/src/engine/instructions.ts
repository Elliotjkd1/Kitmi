import type { Placement } from './types';
import { connectionGraph } from './validate';

export interface Step { n: number; uids: string[]; layer: number }

/**
 * Assign assembly steps from the connection graph. A brick becomes placeable once it sits on the
 * ground layer or connects (above or below) to an already-placed brick; each step takes the lowest
 * placeable layer, capped at maxPerStep bricks. Mutates placement.step and returns the steps.
 */
export function assignSteps(placements: Placement[], maxPerStep = 10): Step[] {
  const g = connectionGraph(placements);
  const placed = new Set<string>();
  const remaining = new Set(placements.map((p) => p.uid));
  const steps: Step[] = [];
  const order = (a: Placement, b: Placement) => a.y - b.y || a.z - b.z || a.x - b.x;
  while (remaining.size) {
    const cands: Placement[] = [];
    for (const uid of remaining) {
      const p = g.byUid.get(uid)!;
      if (p.y === 0 || [...g.adj.get(uid)!.keys()].some((v) => placed.has(v))) cands.push(p);
    }
    let pick: Placement[];
    if (!cands.length) {
      // disconnected leftovers (validation reports these): append in layer order
      pick = [...remaining].map((u) => g.byUid.get(u)!).sort(order).slice(0, maxPerStep);
    } else {
      const minY = Math.min(...cands.map((p) => p.y));
      pick = cands.filter((p) => p.y === minY).sort(order).slice(0, maxPerStep);
    }
    const n = steps.length + 1;
    for (const p of pick) { p.step = n; placed.add(p.uid); remaining.delete(p.uid); }
    steps.push({ n, uids: pick.map((p) => p.uid), layer: pick[0].y });
  }
  return steps;
}

/** Replay steps and confirm they reproduce the final model exactly once per brick. */
export function verifySteps(placements: Placement[], steps: Step[]): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const seen = new Map<string, number>();
  for (const s of steps) for (const u of s.uids) seen.set(u, (seen.get(u) ?? 0) + 1);
  for (const p of placements) {
    const c = seen.get(p.uid) ?? 0;
    if (c !== 1) problems.push(`${p.uid} appears ${c} times in instructions`);
    const s = steps.find((st) => st.uids.includes(p.uid));
    if (s && s.n !== p.step) problems.push(`${p.uid} step mismatch (${p.step} vs ${s.n})`);
  }
  for (const u of seen.keys()) if (!placements.some((p) => p.uid === u)) problems.push(`instruction references unknown brick ${u}`);
  return { ok: problems.length === 0, problems };
}
