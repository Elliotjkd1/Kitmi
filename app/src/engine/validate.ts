import type { Placement, ValidationIssue, ValidationReport } from './types';
import { PART_BY_ID } from './catalog';
import { FACING_VEC } from './primitives';
import { turnCell } from './turn';
import type { Stock } from './decompose';
import { stockKey } from './decompose';

const cellKey = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Brick layers a part occupies (special parts can be several bricks tall; plate-height ones use one layer). */
export function layersOf(p: Placement): number {
  const def = PART_BY_ID[p.part];
  return def?.kind === 'detail' ? Math.max(1, Math.ceil((def.hp ?? 3) / 3)) : 1;
}

export function footprint(p: Placement): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < p.w; i++) for (let j = 0; j < p.d; j++) out.push([p.x + i, p.z + j]);
  return out;
}

const maskCells = (p: Placement, mask: [number, number][]) => { const def = PART_BY_ID[p.part]; return mask.map((c): [number, number] => { const [i, j] = turnCell(c, def.w, def.d, p.facing); return [p.x + i, p.z + j]; }); };

/** Cells whose underside grips the studs below: all of them, except for arches, inverted slopes and slanted wedge edges. */
export function gripCells(p: Placement): [number, number][] {
  const def = PART_BY_ID[p.part], mask = def?.bottomMask ?? (def?.outline && def.studMask);
  return mask ? maskCells(p, mask) : footprint(p);
}

/** Cells on top of a brick that carry studs (a slope's sloped half has none). */
export function studCells(p: Placement): [number, number][] {
  const fp = footprint(p);
  const def = PART_BY_ID[p.part];
  if (def?.kind === 'tile') return []; // tiles are smooth on top
  if (def?.kind === 'detail') {
    // plate-height details carry something only inside a plate layer, where the heights line up
    if (!def.topStuds || (p.flat ? def.hp !== 1 : (def.hp ?? 0) % 3 !== 0)) return [];
    return def.studMask ? maskCells(p, def.studMask) : fp;
  }
  if (PART_BY_ID[p.part]?.kind !== 'slope' || !p.facing) return fp;
  const [fx, fz] = FACING_VEC[p.facing];
  const set = new Set(fp.map(([x, z]) => `${x},${z}`));
  return fp.filter(([x, z]) => set.has(`${x + fx},${z + fz}`)); // outer cells have no neighbour further out
}

export interface Graph { adj: Map<string, Map<string, number>>; byUid: Map<string, Placement> }

/** Stud-connection graph: edge weight = number of connected studs between vertically adjacent bricks. */
export function connectionGraph(placements: Placement[]): Graph {
  const byUid = new Map(placements.map((p) => [p.uid, p]));
  const bottomAt = new Map<string, string>(); // cell -> uid of brick occupying it
  for (const p of placements) for (const [x, z] of gripCells(p)) bottomAt.set(cellKey(x, p.y, z), p.uid);
  const adj = new Map<string, Map<string, number>>(placements.map((p) => [p.uid, new Map()]));
  for (const p of placements) {
    for (const [x, z] of studCells(p)) {
      const above = bottomAt.get(cellKey(x, p.y + layersOf(p), z));
      if (above && above !== p.uid) {
        adj.get(p.uid)!.set(above, (adj.get(p.uid)!.get(above) ?? 0) + 1);
        adj.get(above)!.set(p.uid, (adj.get(above)!.get(p.uid) ?? 0) + 1);
      }
    }
  }
  return { adj, byUid };
}

export function components(g: Graph): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const uid of g.byUid.keys()) {
    if (seen.has(uid)) continue;
    const comp: string[] = [];
    const stack = [uid];
    seen.add(uid);
    while (stack.length) {
      const u = stack.pop()!;
      comp.push(u);
      for (const v of g.adj.get(u)!.keys()) if (!seen.has(v)) { seen.add(v); stack.push(v); }
    }
    out.push(comp);
  }
  return out;
}

export function validate(placements: Placement[], ownedStock: Stock | null): ValidationReport {
  const issues: ValidationIssue[] = [];
  let geometryOk = true;

  // ids
  const seen = new Set<string>();
  for (const p of placements) {
    if (seen.has(p.uid)) { issues.push({ level: 'error', code: 'duplicate-id', message: `Duplicate placement id ${p.uid}`, uids: [p.uid] }); geometryOk = false; }
    seen.add(p.uid);
  }
  // coordinates / dimensions
  for (const p of placements) {
    const def = PART_BY_ID[p.part];
    if (!def) { issues.push({ level: 'error', code: 'unknown-part', message: `Unknown part ${p.part}`, uids: [p.uid] }); geometryOk = false; continue; }
    if (![p.x, p.y, p.z].every(Number.isInteger) || p.y < 0) { issues.push({ level: 'error', code: 'invalid-coordinates', message: `Invalid coordinates on ${p.uid}`, uids: [p.uid] }); geometryOk = false; }
    const okDims = ((p.w === def.w && p.d === def.d) || (p.w === def.d && p.d === def.w)) && def.look !== 'extra';
    if (!okDims) { issues.push({ level: 'error', code: 'invalid-dimensions', message: `${p.uid} footprint ${p.w}x${p.d} does not match ${def.name}`, uids: [p.uid] }); geometryOk = false; }
  }
  // overlaps
  const occ = new Map<string, string>();
  for (const p of placements) for (let ly = 0; ly < layersOf(p); ly++) for (const [x, z] of footprint(p)) {
    const k = cellKey(x, p.y + ly, z);
    if (occ.has(k)) { issues.push({ level: 'error', code: 'overlap', message: `${p.uid} overlaps ${occ.get(k)} at ${k}`, uids: [p.uid, occ.get(k)!] }); geometryOk = false; }
    else occ.set(k, p.uid);
  }

  // connectivity
  const g = connectionGraph(placements);
  const comps = components(g);
  const grounded = comps.filter((c) => c.some((u) => g.byUid.get(u)!.y === 0));
  const floating = comps.filter((c) => !c.some((u) => g.byUid.get(u)!.y === 0));
  const floatingCount = floating.reduce((a, c) => a + c.length, 0);
  if (floatingCount) issues.push({ level: 'error', code: 'floating', message: `${floatingCount} brick(s) are not connected to anything that reaches the ground`, uids: floating.flat() });
  if (grounded.length > 1) issues.push({ level: 'warning', code: 'disconnected', message: `Model is ${grounded.length} separate assemblies standing side by side (not one connected build)` });

  // weak connections: non-ground bricks held by a single stud in total
  let weak = 0;
  const weakUids: string[] = [];
  for (const p of placements) {
    if (p.y === 0) continue;
    const total = [...g.adj.get(p.uid)!.values()].reduce((a, b) => a + b, 0);
    if (total === 1) { weak++; weakUids.push(p.uid); }
  }
  if (weak) issues.push({ level: 'warning', code: 'weak-connection', message: `${weak} brick(s) are held by a single stud`, uids: weakUids });

  // stability: centre of mass vs ground footprint
  let mx = 0, mz = 0, m = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of placements) {
    const a = p.w * p.d;
    mx += (p.x + p.w / 2) * a; mz += (p.z + p.d / 2) * a; m += a;
    if (p.y === 0) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + p.w); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z + p.d); }
  }
  let stability: ValidationReport['stabilityEstimate'] = 'good';
  if (m && minX !== Infinity) {
    mx /= m; mz /= m;
    const margin = Math.min(mx - minX, maxX - mx, mz - minZ, maxZ - mz);
    if (margin < 0) stability = 'poor';
    else if (margin < 1) stability = 'fair';
    const height = Math.max(...placements.map((p) => p.y)) + 1;
    const base = Math.min(maxX - minX, maxZ - minZ);
    if (height * 1.2 > base * 4 && stability === 'good') stability = 'fair';
    if (stability !== 'good') issues.push({ level: 'warning', code: 'stability', message: `Centre of mass is ${margin < 0 ? 'outside' : 'close to the edge of'} the base footprint (estimate)` });
  }
  if (floatingCount || weak > placements.length * 0.1) stability = stability === 'good' ? 'fair' : 'poor';

  // inventory
  let inventoryOk = true;
  if (ownedStock) {
    const used = new Map<string, number>();
    for (const p of placements) if (p.source === 'owned') used.set(stockKey(p.part, p.color), (used.get(stockKey(p.part, p.color)) ?? 0) + 1);
    for (const [k, n] of used) {
      const have = ownedStock.get(k) ?? 0;
      if (n > have) { inventoryOk = false; issues.push({ level: 'error', code: 'over-allocation', message: `Allocated ${n} of ${k} but only ${have} owned` }); }
    }
  } else if (placements.some((p) => p.source === 'owned')) {
    inventoryOk = false; issues.push({ level: 'error', code: 'owned-without-inventory', message: 'Placements marked owned but no inventory supplied' });
  }

  // steps
  const steps = placements.map((p) => p.step);
  if (steps.some((s) => !Number.isInteger(s) || s < 1)) issues.push({ level: 'error', code: 'step-missing', message: 'Some bricks have no assembly step' });

  return {
    geometryVerified: geometryOk,
    inventoryVerified: inventoryOk,
    connected: floatingCount === 0 && grounded.length <= 1,
    stabilityEstimate: stability,
    componentCount: comps.length,
    floatingCount,
    weakConnections: weak,
    issues,
  };
}
