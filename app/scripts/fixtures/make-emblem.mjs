// Writes emblem.json: a hand-drawn crest that exercises the relief op. It is a test drawing, NOT a designer's answer.
import { writeFileSync } from 'node:fs';
const O = (op, label, color, y, h, o = {}) => ({ op, x: 0, y, z: 0, w: 0, h, d: 0, x2: 0, z2: 0, r: 0, color, color2: '', part: '', style: '', points: [], hollow: false, label, ...o });
const M = (label, color, y, points, h = 1) => O('relief', label, color, y, h, { points, style: 'mirror' });
const P = (label, color, y, points, h = 1) => O('relief', label, color, y, h, { points });
const D = (label, part, color, x, y, z, facing = 'S') => ({ ...O('part', label, color, y, 1, { part, style: facing }), x, z });
const ops = [
  P('shield backing', 'Black', 0, [-14, -20, 14, -20, 20, -14, 20, 4, 17, 13, 8, 22, -8, 22, -17, 13, -20, 4, -20, -14], 2),
  // wings: stepped feathers sweeping up and out
  M('wing feather 1', 'Sand Green', 2, [3, -5, 17, -12, 17, -9, 3, -2]),
  M('wing feather 2', 'White', 2, [3, -1, 17, -8, 17, -5, 3, 2]),
  M('wing feather 3', 'Sand Green', 2, [3, 3, 17, -4, 17, -1, 3, 6]),
  M('wing feather 4', 'White', 2, [4, 7, 16, 1, 16, 4, 4, 10]),
  M('wing feather 5', 'Sand Green', 2, [5, 11, 13, 7, 13, 10, 5, 14]),
  // body, head in profile, fanned tail
  P('chest', 'Sand Green', 2, [-3, -8, 3, -8, 3, 6, 1, 12, -1, 12, -3, 6]),
  P('head', 'White', 2, [-3, -16, 0, -18, 4, -18, 6, -16, 3, -9, -3, -9]),
  P('hooked beak', 'White', 2, [-3, -16, -6, -15, -8, -13, -8, -10, -6, -11, -5, -13, -3, -13]),
  P('tail blade middle', 'White', 2, [-1, 13, 1, 13, 2, 20, 0, 21, -2, 20]),
  M('tail blade side', 'Sand Green', 2, [2, 15, 4, 15, 6, 19, 3, 19]),
  // inner drawing
  P('chest ridge', 'White', 3, [-1, -8, 1, -8, 1, 6, 0, 10, -1, 6]),
  M('wing shoulder', 'Sand Green', 3, [4, -5, 12, -9, 12, -8, 4, -4]),
  P('brow', 'Sand Green', 3, [-3, -16, 0, -18, 4, -18, 5, -16, 0, -15]),
  D('eye', 'round_tile', 'Black', -1, 3, -14),
];
writeFileSync(new URL('./emblem.json', import.meta.url), JSON.stringify({ reply: '', title: 'Test hawk crest', summary: 'Hand-drawn test crest, not made by an AI designer.', mode: 'market', budget: 0, budgetScope: 'total', targetPieces: 0, maxPieces: 0, partSize: 'small', smoothTops: false,
  plan: { readAs: 'a hawk crest', kind: 'emblem', known: 'test drawing', landmarks: ['wing feathers', 'hooked beak', 'chest', 'tail blades'], definingFeatures: ['spread wings'], mustSee: ['beak'], view: 'top', scale: '40 studs', silhouette: 'shield', palette: ['White', 'Sand Green', 'Black'], focalPoint: 'head', passes: [] }, ops }));
