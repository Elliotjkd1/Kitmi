import type { ColorDef, ColorId, PartDef, PartId } from './types';

/**
 * Part catalog. Design IDs are the standard LDraw/BrickLink element design numbers
 * (e.g. 3001 = Brick 2 x 4), which are widely documented.
 * basePrice values are CONFIGURABLE SAMPLE ESTIMATES of typical genuine marketplace prices,
 * not live supplier quotes. See docs/research/sourcing-fulfillment.md.
 */
export const PARTS: PartDef[] = [
  { id: '3005', name: 'Brick 1 x 1', kind: 'brick', w: 1, d: 1, h: 1, basePrice: 0.06 },
  { id: '3004', name: 'Brick 1 x 2', kind: 'brick', w: 2, d: 1, h: 1, basePrice: 0.07 },
  { id: '3622', name: 'Brick 1 x 3', kind: 'brick', w: 3, d: 1, h: 1, basePrice: 0.09 },
  { id: '3010', name: 'Brick 1 x 4', kind: 'brick', w: 4, d: 1, h: 1, basePrice: 0.10 },
  { id: '3009', name: 'Brick 1 x 6', kind: 'brick', w: 6, d: 1, h: 1, basePrice: 0.14 },
  { id: '3008', name: 'Brick 1 x 8', kind: 'brick', w: 8, d: 1, h: 1, basePrice: 0.20 },
  { id: '3003', name: 'Brick 2 x 2', kind: 'brick', w: 2, d: 2, h: 1, basePrice: 0.10 },
  { id: '3002', name: 'Brick 2 x 3', kind: 'brick', w: 3, d: 2, h: 1, basePrice: 0.13 },
  { id: '3001', name: 'Brick 2 x 4', kind: 'brick', w: 4, d: 2, h: 1, basePrice: 0.15 },
  { id: '2456', name: 'Brick 2 x 6', kind: 'brick', w: 6, d: 2, h: 1, basePrice: 0.25 },
  { id: '3007', name: 'Brick 2 x 8', kind: 'brick', w: 8, d: 2, h: 1, basePrice: 0.35 },
  { id: '3040', name: 'Slope 45° 2 x 1', kind: 'slope', w: 1, d: 2, h: 1, basePrice: 0.08 },
  { id: '3039', name: 'Slope 45° 2 x 2', kind: 'slope', w: 2, d: 2, h: 1, basePrice: 0.11 },
  { id: '3062b', name: 'Brick Round 1 x 1', kind: 'round', w: 1, d: 1, h: 1, basePrice: 0.07 },
  // plates: 1/3 brick height, studs on top (plate layers: thin bases, chassis, roofs)
  { id: '3024', name: 'Plate 1 x 1', kind: 'plate', w: 1, d: 1, h: 1, basePrice: 0.04 },
  { id: '3023', name: 'Plate 1 x 2', kind: 'plate', w: 2, d: 1, h: 1, basePrice: 0.05 },
  { id: '3623', name: 'Plate 1 x 3', kind: 'plate', w: 3, d: 1, h: 1, basePrice: 0.07 },
  { id: '3710', name: 'Plate 1 x 4', kind: 'plate', w: 4, d: 1, h: 1, basePrice: 0.08 },
  { id: '3666', name: 'Plate 1 x 6', kind: 'plate', w: 6, d: 1, h: 1, basePrice: 0.12 },
  { id: '3460', name: 'Plate 1 x 8', kind: 'plate', w: 8, d: 1, h: 1, basePrice: 0.15 },
  { id: '3022', name: 'Plate 2 x 2', kind: 'plate', w: 2, d: 2, h: 1, basePrice: 0.07 },
  { id: '3021', name: 'Plate 2 x 3', kind: 'plate', w: 3, d: 2, h: 1, basePrice: 0.09 },
  { id: '3020', name: 'Plate 2 x 4', kind: 'plate', w: 4, d: 2, h: 1, basePrice: 0.11 },
  { id: '3795', name: 'Plate 2 x 6', kind: 'plate', w: 6, d: 2, h: 1, basePrice: 0.18 },
  { id: '3034', name: 'Plate 2 x 8', kind: 'plate', w: 8, d: 2, h: 1, basePrice: 0.25 },
  // tiles: 1/3 brick height, smooth top (used by the optional "smooth tops" finish)
  { id: '3070b', name: 'Tile 1 x 1', kind: 'tile', w: 1, d: 1, h: 1, basePrice: 0.06 },
  { id: '3069b', name: 'Tile 1 x 2', kind: 'tile', w: 2, d: 1, h: 1, basePrice: 0.07 },
  { id: '63864', name: 'Tile 1 x 3', kind: 'tile', w: 3, d: 1, h: 1, basePrice: 0.10 },
  { id: '2431', name: 'Tile 1 x 4', kind: 'tile', w: 4, d: 1, h: 1, basePrice: 0.12 },
  { id: '3068b', name: 'Tile 2 x 2', kind: 'tile', w: 2, d: 2, h: 1, basePrice: 0.11 },
  { id: '87079', name: 'Tile 2 x 4', kind: 'tile', w: 4, d: 2, h: 1, basePrice: 0.25 },
  // masonry-profile brick: swapped in for visible 1x2 bricks where a script asks for a masonry texture
  { id: '98283', name: 'Brick 1 x 2 Masonry Profile', kind: 'brick', w: 2, d: 1, h: 1, basePrice: 0.13 },
  // special parts placed whole by "part" ops (prices: US Pick a Brick snapshot 2026-12-21 where known, else estimates)
  { id: '60592', name: 'Window 1 x 2 x 2 Flat Front', kind: 'detail', w: 2, d: 1, h: 2, hp: 6, look: 'window', topStuds: true, basePrice: 0.20, extras: [{ part: '60601', color: 'glass', qty: 1 }] },
  { id: '60594', name: 'Window 1 x 4 x 3', kind: 'detail', w: 4, d: 1, h: 3, hp: 9, look: 'lattice-window', topStuds: true, basePrice: 0.25, extras: [{ part: '60607', color: 'second', qty: 2 }] },
  { id: '60596', name: 'Door Frame 1 x 4 x 6', kind: 'detail', w: 4, d: 1, h: 6, hp: 18, look: 'door', topStuds: true, basePrice: 0.36, extras: [{ part: '60623', color: 'second', qty: 1 }] },
  { id: '33303', name: 'Fence 1 x 4 x 2 Pickets', kind: 'detail', w: 4, d: 1, h: 2, hp: 6, look: 'fence', basePrice: 0.30 },
  { id: '24866', name: 'Plate Round 1 x 1 with Flower Edge', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, look: 'flower', basePrice: 0.05 },
  { id: '6141', name: 'Plate Round 1 x 1', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, look: 'round-plate', basePrice: 0.05, bl: '4073' },
  { id: '98138', name: 'Tile Round 1 x 1', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, look: 'round-tile', basePrice: 0.05 },
  { id: '87087', name: 'Brick 1 x 1 with Stud on 1 Side', kind: 'detail', w: 1, d: 1, h: 1, hp: 3, topStuds: true, look: 'side-stud', basePrice: 0.08, extras: [{ part: '98138', color: 'second', qty: 1 }] },
  { id: '4870', name: 'Plate 2 x 2 with Wheel Holders', kind: 'detail', w: 4, d: 2, h: 1, hp: 3, look: 'wheels', topStuds: true, studMask: [[1, 0], [2, 0], [1, 1], [2, 1]], basePrice: 0.10, extras: [{ part: '4624', color: 'wheel', qty: 2 }, { part: '3139', color: 'tyre', qty: 2 }] },
  { id: '973c01', name: 'Minifigure Torso with Arms and Hands', kind: 'detail', w: 2, d: 1, h: 4, hp: 12, look: 'figure', basePrice: 0.93, extras: [{ part: '3626cp01', color: 'skin', qty: 1 }, { part: '970c00', color: 'second', qty: 1 }] },
  // elements that only come with a special part above (never placed alone)
  { id: '4624', name: 'Wheel 8mm D. x 6mm', kind: 'detail', w: 1, d: 1, h: 1, look: 'extra', basePrice: 0.05 },
  { id: '3139', name: 'Tyre 14mm D. x 4mm Smooth', kind: 'detail', w: 1, d: 1, h: 1, look: 'extra', basePrice: 0.05 },
  { id: '60601', name: 'Glass for Window 1 x 2 x 2 Flat Front', kind: 'detail', w: 2, d: 1, h: 1, look: 'extra', basePrice: 0.10 },
  { id: '60607', name: 'Window 1 x 2 x 3 Pane Lattice Diamond', kind: 'detail', w: 2, d: 1, h: 1, look: 'extra', basePrice: 0.14 },
  { id: '60623', name: 'Door 1 x 4 x 6 with 4 Panes', kind: 'detail', w: 4, d: 1, h: 1, look: 'extra', basePrice: 0.53 },
  { id: '3626cp01', name: 'Minifigure Head, Smile', kind: 'detail', w: 1, d: 1, h: 1, look: 'extra', basePrice: 0.30, bl: '3626bp01' },
  { id: '970c00', name: 'Minifigure Hips and Legs', kind: 'detail', w: 2, d: 1, h: 1, look: 'extra', basePrice: 0.75 },
];

/** Names the designer uses for special parts ("part" ops) -> part id. */
export const DETAIL_PARTS: Record<string, { id: PartId; use: string }> = {
  window_small: { id: '60592', use: 'window 2 wide x 2 bricks tall, frame in color, clear glass' },
  window_large: { id: '60594', use: 'window 4 wide x 3 bricks tall, frame in color, two diamond lattice panes in color2' },
  door: { id: '60596', use: 'door frame 4 wide x 6 bricks tall in color, four-pane door in color2' },
  picket_fence: { id: '33303', use: 'picket fence 4 wide x 2 bricks tall' },
  flower: { id: '24866', use: '1x1 flower (plate height), placed on top of a stud; nothing goes on it' },
  round_plate: { id: '6141', use: '1x1 round plate (plate height): buds, knobs, berries, lamps' },
  round_tile: { id: '98138', use: '1x1 round tile (plate height, smooth): eyes, buttons, lamp lenses, cobbles' },
  slope_1x2: { id: '3040', use: '45° slope 1 wide x 2 deep, 1 brick tall: high stud row at the back, slopes down toward the facing side (style N/E/S/W). Tapered ears, beaks, noses, sign ends, roof tips' },
  slope_2x2: { id: '3039', use: '45° slope 2 wide x 2 deep, 1 brick tall, sloping down toward the facing side: bigger ears, snouts, hoods, awning ends' },
  tile_1x2: { id: '3069b', use: 'smooth 1x2 tile (plate height, no studs; nothing goes on it): closed eyelids, mouths, stripes, sign faces, shelf edges. Long side faces the style direction' },
  side_eye: { id: '87087', use: '1x1 brick with a stud on its facing side carrying a 1x1 round tile in color2 (sticks out a plate thickness): eyes, headlights, portholes and buttons on vertical faces. Face it toward the viewer (S or E)' },
  round_brick: { id: '3062b', use: '1x1 round brick (1 brick tall): posts, lamp posts, trunks, chimney pots' },
  wheel_pair: { id: '4870', use: 'two real wheels on a 2x2 holder plate: footprint 4 wide (the wheels stick out 1 stud each side) x 2 deep, 1 brick tall; the axle runs along x when style is S/N, along z when E/W. Build the chassis on its 2 middle columns; keep the 1-stud wheel columns empty one layer above (wheel arches)' },
  figure: { id: '973c01', use: 'minifigure 2 wide x 4 bricks tall: torso color, legs color2, yellow head' },
};
export const DETAIL_NAME_BY_ID: Record<PartId, string> = Object.fromEntries(Object.entries(DETAIL_PARTS).map(([k, v]) => [v.id, k]));

export const PART_BY_ID: Record<PartId, PartDef> = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** Rectangular bricks, largest area first (greedy decomposition order). */
export const RECT_BRICKS = PARTS.filter((p) => p.kind === 'brick' && p.id !== '98283').sort((a, b) => b.w * b.d - a.w * a.d || b.w - a.w);
/** Plates, largest area first (used for plate layers). */
export const RECT_PLATES = PARTS.filter((p) => p.kind === 'plate').sort((a, b) => b.w * b.d - a.w * a.d || b.w - a.w);

/**
 * Colors: LDraw codes with BrickLink ids for wanted-list export.
 * Mapping believed correct from public LDraw / BrickLink color guides; verify before ordering.
 */
export const COLORS: ColorDef[] = [
  { id: 15, name: 'White', hex: '#F4F4F0', blId: 1 },
  { id: 0, name: 'Black', hex: '#1B2A34', blId: 11 },
  { id: 4, name: 'Red', hex: '#C91A09', blId: 5 },
  { id: 1, name: 'Blue', hex: '#0055BF', blId: 7 },
  { id: 14, name: 'Yellow', hex: '#F2CD37', blId: 3 },
  { id: 2, name: 'Green', hex: '#237841', blId: 6 },
  { id: 10, name: 'Bright Green', hex: '#4B9F4A', blId: 36 },
  { id: 27, name: 'Lime', hex: '#BBE90B', blId: 34 },
  { id: 288, name: 'Dark Green', hex: '#184632', blId: 80 },
  { id: 25, name: 'Orange', hex: '#FE8A18', blId: 4 },
  { id: 19, name: 'Tan', hex: '#E4CD9E', blId: 2 },
  { id: 28, name: 'Dark Tan', hex: '#958A73', blId: 69 },
  { id: 70, name: 'Reddish Brown', hex: '#582A12', blId: 88 },
  { id: 71, name: 'Light Bluish Gray', hex: '#A0A5A9', blId: 86 },
  { id: 72, name: 'Dark Bluish Gray', hex: '#6C6E68', blId: 85 },
  { id: 320, name: 'Dark Red', hex: '#720E0F', blId: 59 },
  { id: 272, name: 'Dark Blue', hex: '#0A3463', blId: 63 },
  { id: 322, name: 'Medium Azure', hex: '#36AEBF', blId: 156 },
  { id: 29, name: 'Bright Pink', hex: '#E4ADC8', blId: 104 },
  { id: 47, name: 'Trans-Clear', hex: '#E8F4FA', blId: 12, trans: true },
];

export const COLOR_BY_ID: Record<number, ColorDef> = Object.fromEntries(COLORS.map((c) => [c.id, c]));

export const colorName = (id: ColorId) => COLOR_BY_ID[id]?.name ?? `Color ${id}`;
export const partName = (id: PartId) => PART_BY_ID[id]?.name ?? `Part ${id}`;

/** Words customers use -> color id. */
export const COLOR_WORDS: [string, ColorId][] = [
  ['light bluish gray', 71], ['light gray', 71], ['light grey', 71], ['dark bluish gray', 72], ['dark gray', 72], ['dark grey', 72],
  ['dark green', 288], ['bright green', 10], ['dark red', 320], ['dark blue', 272], ['navy', 272], ['dark tan', 28],
  ['reddish brown', 70], ['medium azure', 322], ['light blue', 322], ['sky blue', 322], ['azure', 322], ['teal', 322],
  ['pink', 29], ['white', 15], ['black', 0], ['red', 4], ['blue', 1], ['yellow', 14], ['gold', 14], ['green', 2],
  ['lime', 27], ['orange', 25], ['tan', 19], ['beige', 19], ['sand', 19], ['brown', 70], ['wood', 70], ['wooden', 70],
  ['gray', 71], ['grey', 71], ['silver', 71], ['stone', 71], ['clear', 47], ['glass', 47], ['maroon', 320],
];

/**
 * Part/color availability. Production should load this from the Rebrickable elements
 * table; here it is a conservative SAMPLE: common colors are assumed available for the
 * basic bricks, a reduced palette for slopes/round bricks and long bricks.
 */
const COMMON = [15, 0, 4, 1, 14, 2, 10, 25, 19, 28, 70, 71, 72, 320, 272, 322, 288, 27, 29];
const LIMITED = [15, 0, 4, 1, 14, 2, 10, 19, 70, 71, 72, 320, 272, 28, 288];
const AVAILABILITY: Record<PartId, number[]> = {
  '3005': [...COMMON, 47], '3004': [...COMMON, 47], '3622': COMMON, '3010': COMMON, '3009': LIMITED, '3008': LIMITED,
  '3003': COMMON, '3002': COMMON, '3001': COMMON, '2456': LIMITED, '3007': LIMITED,
  '3040': COMMON, '3039': COMMON, '3062b': [...COMMON, 47],
  '3024': [...COMMON, 47], '3023': COMMON, '3623': COMMON, '3710': COMMON, '3666': COMMON, '3460': LIMITED,
  '3022': COMMON, '3021': COMMON, '3020': COMMON, '3795': COMMON, '3034': LIMITED,
  '3070b': [...COMMON, 47], '3069b': COMMON, '63864': LIMITED, '2431': COMMON, '3068b': COMMON, '87079': LIMITED,
  '98283': [15, 0, 19, 28, 70, 71, 72, 320, 4],
  '60592': COMMON, '60601': [47], '60594': LIMITED, '60607': [0, 15, 70, 72, 71], '60596': LIMITED, '60623': LIMITED, '33303': LIMITED,
  '24866': [15, 4, 14, 29, 25, 1, 322, 27, 10], '6141': [...COMMON, 47], '98138': [...COMMON, 47], '87087': COMMON, '973c01': COMMON, '4870': [0, 71, 72, 15, 4, 1, 14], '4624': [71, 15, 0, 14, 4], '3139': [0], '3626cp01': [14], '970c00': COMMON,
};

export const isAvailable = (part: PartId, color: ColorId) => AVAILABILITY[part]?.includes(color) ?? false;

/** Perceptual-ish color distance used for substitutions. */
export function colorDistance(a: ColorId, b: ColorId): number {
  const h = (id: ColorId) => {
    const hex = COLOR_BY_ID[id]?.hex ?? '#888888';
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  };
  const [r1, g1, b1] = h(a);
  const [r2, g2, b2] = h(b);
  const rm = (r1 + r2) / 2;
  return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2);
}
