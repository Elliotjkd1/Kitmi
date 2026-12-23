import { PART_BY_ID } from './catalog';
import type { Placement } from './types';

/** Plates and tiles are a third of a brick tall. Heights here are in brick heights (1 = 9.6 mm). */
export const PLATE_H = 1 / 3;

/** Height of a part in brick heights. */
export function partHeight(p: Placement): number {
  const def = PART_BY_ID[p.part];
  if (def?.kind === 'detail') return (def.hp ?? 3) / 3;
  return def?.kind === 'plate' || def?.kind === 'tile' ? PLATE_H : 1;
}

/**
 * Bottom of each layer, in brick heights. A layer that holds plates is a plate layer (the decomposer puts only
 * plates in it), so it is 1/3 tall; every other layer is a full brick tall. Tiles cap the top of a column and
 * do not change their layer's height.
 */
export function layerOffsets(ps: Placement[]): (y: number) => number {
  const plate = new Set<number>();
  let maxY = 0;
  for (const p of ps) { if (p.flat || PART_BY_ID[p.part]?.kind === 'plate') plate.add(p.y); maxY = Math.max(maxY, p.y); }
  const off = [0];
  for (let y = 0; y <= maxY; y++) off.push(off[y] + (plate.has(y) ? PLATE_H : 1));
  return (y: number) => (y < off.length ? off[Math.max(0, y)] : off[off.length - 1] + (y - off.length + 1));
}

/** Overall model height in brick heights (top of the highest part). */
export function heightUnits(ps: Placement[]): number {
  const at = layerOffsets(ps);
  let h = 0;
  for (const p of ps) h = Math.max(h, at(p.y) + partHeight(p));
  return Math.round(h * 100) / 100;
}
