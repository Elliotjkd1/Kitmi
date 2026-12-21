import type { BuildOp, DesignIntent } from './types';

/**
 * A hand-written example script (not AI output): used for the landing-page showcase and as a test fixture.
 * It is labelled "example design" wherever it is shown.
 */

const O = (op: BuildOp['op'], label: string, color: string, x: number, y: number, z: number, w = 1, h = 1, d = 1, extra: Partial<BuildOp> = {}): BuildOp =>
  ({ op, x, y, z, w, h, d, x2: 0, z2: 0, r: 0, color, color2: '', part: '', style: '', hollow: false, label, ...extra });
const D = (label: string, part: string, color: string, x: number, y: number, z: number, facing = 'S', color2 = '') => O('part', label, color, x, y, z, 1, 1, 1, { part, style: facing, color2 });
const P = (label: string, color: string, x: number, y: number, z: number, w = 1, h = 1, d = 1) => O('paint', label, color, x, y, z, w, h, d);

function braces(face: 'front' | 'back'): BuildOp[] {
  const z = face === 'front' ? 10 : -1;
  const out: BuildOp[] = [];
  for (let k = 0; k < 4; k++) {
    out.push(P(`${face} left brace`, 'Black', 0 + k, 8 + k, z));
    out.push(P(`${face} right brace`, 'Black', 15 - k, 8 + k, z));
  }
  return out;
}

export const TUDOR_SCRIPT_OPS: BuildOp[] = [
  O('base', 'garden base', 'Green', 0, 0, 0, 2),
  // ground storey: 16 x 10, 7 layers
  O('box', 'ground storey', 'White', 0, 0, 0, 16, 7, 10, { hollow: true }),
  P('brick plinth', 'Dark Red', 0, 0, 0, 16, 1, 10),
  P('ground corner post', 'Black', 0, 0, 0, 1, 7, 1), P('ground corner post', 'Black', 15, 0, 0, 1, 7, 1),
  P('ground corner post', 'Black', 0, 0, 9, 1, 7, 1), P('ground corner post', 'Black', 15, 0, 9, 1, 7, 1),
  P('front post', 'Black', 5, 0, 9, 1, 7, 1), P('front post', 'Black', 10, 0, 9, 1, 7, 1),
  P('back post', 'Black', 5, 0, 0, 1, 7, 1), P('back post', 'Black', 10, 0, 0, 1, 7, 1),
  P('ground top beam', 'Black', 0, 6, 0, 16, 1, 10),
  D('front door', 'door', 'Reddish Brown', 6, 0, 9, 'S', 'Dark Green'),
  D('front window', 'window_small', 'White', 2, 2, 9), D('front window', 'window_small', 'White', 12, 2, 9),
  P('shutter', 'Medium Azure', 1, 2, 9, 1, 2, 1), P('shutter', 'Medium Azure', 4, 2, 9, 1, 2, 1),
  P('shutter', 'Medium Azure', 11, 2, 9, 1, 2, 1), P('shutter', 'Medium Azure', 14, 2, 9, 1, 2, 1),
  D('back window', 'window_small', 'White', 7, 2, 0, 'N'),
  D('side window', 'window_small', 'White', 0, 2, 4, 'W'), D('side window', 'window_small', 'White', 15, 2, 4, 'E'),
  // window boxes with flowers under the front windows
  O('box', 'window box', 'Reddish Brown', 2, 0, 10, 2, 2, 1), O('box', 'window box', 'Reddish Brown', 12, 0, 10, 2, 2, 1),
  D('flower', 'flower', 'Bright Pink', 2, 2, 10), D('flower', 'flower', 'Yellow', 3, 2, 10),
  D('flower', 'flower', 'White', 12, 2, 10), D('flower', 'flower', 'Bright Pink', 13, 2, 10),
  // jettied upper storey: overhangs 1 stud on every side
  O('box', 'jettied upper storey', 'White', -1, 7, -1, 18, 6, 12, { hollow: true }),
  P('jetty beam', 'Black', -1, 7, -1, 18, 1, 12),
  P('upper top beam', 'Black', -1, 12, -1, 18, 1, 12),
  P('upper corner post', 'Black', -1, 7, -1, 1, 6, 1), P('upper corner post', 'Black', 16, 7, -1, 1, 6, 1),
  P('upper corner post', 'Black', -1, 7, 10, 1, 6, 1), P('upper corner post', 'Black', 16, 7, 10, 1, 6, 1),
  P('upper front post', 'Black', 4, 7, 10, 1, 6, 1), P('upper front post', 'Black', 11, 7, 10, 1, 6, 1),
  P('upper back post', 'Black', 4, 7, -1, 1, 6, 1), P('upper back post', 'Black', 11, 7, -1, 1, 6, 1),
  ...braces('front'), ...braces('back'),
  D('lattice window', 'window_large', 'Reddish Brown', 6, 8, 10, 'S', 'Black'), D('lattice window', 'window_large', 'Reddish Brown', 6, 8, -1, 'N', 'Black'),
  D('gable-side window', 'window_small', 'Reddish Brown', -1, 9, 4, 'W'), D('gable-side window', 'window_small', 'Reddish Brown', 16, 9, 4, 'E'),
  // steep gable roof, ridge along x
  O('roof', 'shingled gable roof', 'Dark Red', -1, 13, -1, 18, 0, 12, { style: 'gable_x', hollow: true, color2: 'Red' }),
  // chimney on the east side, rising above the ridge
  O('box', 'chimney stack', 'Light Bluish Gray', 17, 0, 4, 2, 21, 2, { style: 'masonry', color2: 'Dark Bluish Gray' }),
  O('box', 'chimney cap', 'Dark Bluish Gray', 17, 21, 4, 2, 1, 2),
  // garden
  O('box', 'front path', 'Tan', 7, 0, 10, 2, 1, 2),
  D('picket fence', 'picket_fence', 'White', 0, 0, 11), D('picket fence', 'picket_fence', 'White', 12, 0, 11),
  D('lamp', 'round_brick', 'Black', 10, 0, 10), D('lamp glow', 'round_tile', 'Yellow', 10, 1, 10),
  O('box', 'tree trunk', 'Reddish Brown', -4, 0, 6, 1, 4, 1),
  O('dome', 'tree canopy', 'Dark Green', -4, 4, 6, 1, 3, 1, { r: 2 }),
];

export function tudorExample(): DesignIntent {
  return {
    title: 'Tudor cottage (example design)',
    script: { title: 'Tudor cottage (example design)', summary: 'Hand-written example: timber-framed cottage with a jettied upper storey, real lattice windows and a four-pane door, blue shutters, flower boxes, a shingled roof, a stone chimney, a picket fence and a garden tree.', ops: TUDOR_SCRIPT_OPS },
    mode: 'market', allowColorSubstitution: true, partSize: 'small', notes: [],
  };
}
