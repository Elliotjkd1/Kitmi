import type { Facing } from './types';

/** Turn a point of a part (drawn facing south, w wide and d deep) to its facing. Same turn as the 3D geometry. */
export function turnPoint([x, z]: [number, number], w: number, d: number, facing: Facing = 'S'): [number, number] {
  return facing === 'E' ? [z, w - x] : facing === 'N' ? [w - x, d - z] : facing === 'W' ? [d - z, x] : [x, z];
}
export function turnCell([i, j]: [number, number], w: number, d: number, facing: Facing = 'S'): [number, number] {
  return facing === 'E' ? [j, w - 1 - i] : facing === 'N' ? [w - 1 - i, d - 1 - j] : facing === 'W' ? [d - 1 - j, i] : [i, j];
}
