import type { ColorDef, ColorId, PartDef, PartId } from './types';
import made from './parts-data.json';

/** Outline of a quarter circle corner: centre (c,c), radius r, from the east edge to the south edge. */
const arc = (c: number, r: number, n = 10): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [c + r * Math.cos((i / n) * (Math.PI / 2)), c + r * Math.sin((i / n) * (Math.PI / 2))]);
const circle = (c: number, r: number, n = 28): [number, number][] => Array.from({ length: n }, (_, i) => [c + r * Math.cos((i / n) * 2 * Math.PI), c + r * Math.sin((i / n) * 2 * Math.PI)]);
/** Side view of a curved slope: high at the back, rolling down to the front. */
const bow = (d: number, h: number): [number, number][] => [[0, 0], [d, 0], [d, 0.14], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [d * Math.cos(a), 0.14 + (h - 0.16) * Math.sin(a)]; })];
/** Front view of an arch: one-stud legs with a round opening between them. */
const vault = (w: number, rise: number): [number, number][] => [[0, 0], [1, 0], ...Array.from({ length: 11 }, (_, i): [number, number] => { const a = Math.PI - (i / 10) * Math.PI; return [w / 2 + (w / 2 - 1) * Math.cos(a), rise * Math.sin(a)]; }), [w - 1, 0], [w, 0], [w, 1.17], [0, 1.17]];
const col = (x: number, n: number): [number, number][] => Array.from({ length: n }, (_, z) => [x, z]);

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
  { id: '6141', name: 'Plate Round 1 x 1', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, topStuds: true, look: 'round-plate', basePrice: 0.05, bl: '4073' },
  { id: '98138', name: 'Tile Round 1 x 1', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, look: 'round-tile', basePrice: 0.05 },
  { id: '87087', name: 'Brick 1 x 1 with Stud on 1 Side', kind: 'detail', w: 1, d: 1, h: 1, hp: 3, topStuds: true, look: 'side-stud', basePrice: 0.08, extras: [{ part: '98138', color: 'second', qty: 1 }] },
  { id: '4870', name: 'Plate 2 x 2 with Wheel Holders', kind: 'detail', w: 4, d: 2, h: 1, hp: 3, look: 'wheels', topStuds: true, studMask: [[1, 0], [2, 0], [1, 1], [2, 1]], basePrice: 0.10, extras: [{ part: '34337', color: 'wheel', qty: 2 }, { part: '59895', color: 'tyre', qty: 2 }] },
  { id: '973c01', name: 'Minifigure Torso with Arms and Hands', kind: 'detail', w: 2, d: 1, h: 4, hp: 12, look: 'figure', basePrice: 0.93, extras: [{ part: '3626cp01', color: 'skin', qty: 1 }, { part: '970c00', color: 'second', qty: 1 }] },
  // shaped parts, all facing south in their own frame. Outlines, handedness and stud places were measured from the LDraw part files.
  { id: '43723', name: 'Wedge Plate 3 x 2 Left', kind: 'detail', w: 2, d: 3, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.10, outline: [[0, 0], [2, 0], [1, 3], [0, 3]], studMask: col(0, 3) },
  { id: '43722', name: 'Wedge Plate 3 x 2 Right', kind: 'detail', w: 2, d: 3, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.10, outline: [[0, 0], [2, 0], [2, 3], [1, 3]], studMask: col(1, 3) },
  { id: '41770', name: 'Wedge Plate 4 x 2 Left', kind: 'detail', w: 2, d: 4, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.12, outline: [[0, 0], [2, 0], [1, 4], [0, 4]], studMask: col(0, 4) },
  { id: '41769', name: 'Wedge Plate 4 x 2 Right', kind: 'detail', w: 2, d: 4, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.12, outline: [[0, 0], [2, 0], [2, 4], [1, 4]], studMask: col(1, 4) },
  { id: '54384', name: 'Wedge Plate 6 x 3 Left', kind: 'detail', w: 3, d: 6, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.25, outline: [[0, 0], [3, 0], [1, 6], [0, 6]], studMask: [...col(0, 6), ...col(1, 3)] },
  { id: '54383', name: 'Wedge Plate 6 x 3 Right', kind: 'detail', w: 3, d: 6, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.25, outline: [[0, 0], [3, 0], [3, 6], [2, 6]], studMask: [...col(2, 6), ...col(1, 3)] },
  { id: '24299', name: 'Wedge Plate 2 x 2 Left', kind: 'detail', w: 2, d: 2, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.09, outline: [[0, 0], [2, 0], [1, 2], [0, 2]], studMask: col(0, 2) },
  { id: '24307', name: 'Wedge Plate 2 x 2 Right', kind: 'detail', w: 2, d: 2, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.09, outline: [[0, 0], [2, 0], [2, 2], [1, 2]], studMask: col(1, 2) },
  { id: '26601', name: 'Wedge Plate 2 x 2 Cut Corner', kind: 'detail', w: 2, d: 2, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.08, outline: [[0, 0], [2, 0], [2, 1], [1, 2], [0, 2]], studMask: [[0, 0], [1, 0], [0, 1]] },
  { id: '2450', name: 'Wedge Plate 3 x 3 Cut Corner', kind: 'detail', w: 3, d: 3, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.12, outline: [[0, 0], [3, 0], [3, 1], [1, 3], [0, 3]], studMask: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2]] },
  { id: '30503', name: 'Wedge Plate 4 x 4 Cut Corner', kind: 'detail', w: 4, d: 4, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.20, outline: [[0, 0], [4, 0], [4, 1], [1, 4], [0, 4]], studMask: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [0, 3]] },
  { id: '30357', name: 'Plate Round Corner 3 x 3', kind: 'detail', w: 3, d: 3, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.12, outline: [[0, 0], [3, 0], ...arc(1, 2), [0, 3]], studMask: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]] },
  { id: '30565', name: 'Plate Round Corner 4 x 4', kind: 'detail', w: 4, d: 4, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.22, outline: [[0, 0], ...arc(0, 4, 14)], studMask: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [0, 3]] },
  { id: '4032a', name: 'Plate Round 2 x 2', kind: 'detail', w: 2, d: 2, h: 1, hp: 1, look: 'shape', topStuds: true, basePrice: 0.08, bl: '4032', outline: circle(1, 0.98) },
  { id: '14769', name: 'Tile Round 2 x 2', kind: 'detail', w: 2, d: 2, h: 1, hp: 1, look: 'shape', basePrice: 0.11, outline: circle(1, 0.98) },
  { id: '25269', name: 'Tile Round 1 x 1 Quarter', kind: 'detail', w: 1, d: 1, h: 1, hp: 1, look: 'shape', basePrice: 0.05, outline: [[0, 0], ...arc(0, 0.98)] },
  { id: '2412b', name: 'Tile 1 x 2 Grille', kind: 'detail', w: 2, d: 1, h: 1, hp: 1, look: 'shape', basePrice: 0.06, outline: [[0, 0], [2, 0], [2, 1], [0, 1]], grille: true },
  { id: '54200', name: 'Slope 30° 1 x 1 x 2/3', kind: 'detail', w: 1, d: 1, h: 1, hp: 2, look: 'shape', basePrice: 0.05, side: [[0, 0], [1, 0], [1, 0.2], [0.05, 0.78], [0, 0.78]] },
  { id: '85984', name: 'Slope 30° 1 x 2 x 2/3', kind: 'detail', w: 2, d: 1, h: 1, hp: 2, look: 'shape', basePrice: 0.07, side: [[0, 0], [1, 0], [1, 0.2], [0.05, 0.78], [0, 0.78]] },
  { id: '11477', name: 'Slope Curved 2 x 1', kind: 'detail', w: 1, d: 2, h: 1, hp: 2, look: 'shape', basePrice: 0.06, side: bow(2, 0.8) },
  { id: '15068', name: 'Slope Curved 2 x 2', kind: 'detail', w: 2, d: 2, h: 1, hp: 2, look: 'shape', basePrice: 0.10, side: bow(2, 0.8) },
  { id: '50950', name: 'Slope Curved 3 x 1', kind: 'detail', w: 1, d: 3, h: 1, hp: 2, look: 'shape', basePrice: 0.08, side: bow(3, 0.8) },
  { id: '4286', name: 'Slope 33° 3 x 1', kind: 'detail', w: 1, d: 3, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.10, studMask: [[0, 0]], side: [[0, 0], [3, 0], [3, 0.22], [1, 1.17], [0, 1.17]] },
  { id: '60481', name: 'Slope 65° 2 x 1 x 2', kind: 'detail', w: 1, d: 2, h: 2, hp: 6, look: 'shape', topStuds: true, basePrice: 0.14, studMask: [[0, 0]], side: [[0, 0], [2, 0], [2, 0.22], [1, 2.37], [0, 2.37]] },
  { id: '3665', name: 'Slope Inverted 45° 2 x 1', kind: 'detail', w: 1, d: 2, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.09, bottomMask: [[0, 0]], side: [[0, 0], [1, 0], [2, 0.95], [2, 1.17], [0, 1.17]] },
  { id: '3660', name: 'Slope Inverted 45° 2 x 2', kind: 'detail', w: 2, d: 2, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.13, bottomMask: [[0, 0], [1, 0]], side: [[0, 0], [1, 0], [2, 0.95], [2, 1.17], [0, 1.17]] },
  { id: '4490', name: 'Arch 1 x 3', kind: 'detail', w: 3, d: 1, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.12, bottomMask: [[0, 0], [2, 0]], front: vault(3, 0.5) },
  { id: '3659', name: 'Arch 1 x 4', kind: 'detail', w: 4, d: 1, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.14, bottomMask: [[0, 0], [3, 0]], front: vault(4, 0.85) },
  { id: '3941', name: 'Brick Round 2 x 2', kind: 'detail', w: 2, d: 2, h: 1, hp: 3, look: 'shape', topStuds: true, basePrice: 0.14, outline: circle(1, 0.98) },
  { id: '59900', name: 'Cone 1 x 1', kind: 'detail', w: 1, d: 1, h: 1, hp: 3, look: 'cone', topStuds: true, basePrice: 0.06 },
  // big plates: only for the backing of flat pictures (relief builds)
  { id: '3031', name: 'Plate 4 x 4', kind: 'plate', w: 4, d: 4, h: 1, basePrice: 0.22 },
  { id: '3032', name: 'Plate 4 x 6', kind: 'plate', w: 6, d: 4, h: 1, basePrice: 0.32 },
  { id: '3035', name: 'Plate 4 x 8', kind: 'plate', w: 8, d: 4, h: 1, basePrice: 0.42 },
  { id: '3036', name: 'Plate 6 x 8', kind: 'plate', w: 8, d: 6, h: 1, basePrice: 0.60 },
  { id: '41539', name: 'Plate 8 x 8', kind: 'plate', w: 8, d: 8, h: 1, basePrice: 0.80 },
  // elements that only come with a special part above (never placed alone)
  { id: '34337', name: 'Wheel 8mm D. x 6mm', kind: 'detail', w: 1, d: 1, h: 1, look: 'extra', basePrice: 0.05 },
  { id: '59895', name: 'Tyre 14mm D. x 4mm Smooth', kind: 'detail', w: 1, d: 1, h: 1, look: 'extra', basePrice: 0.05 },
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
  wedge_left: { id: '41770', use: 'wedge plate 2 wide x 4 deep, plate height: the east edge slants in toward the facing side (wings, tail fins, blades, bonnet edges). Nothing goes on it outside a relief' },
  wedge_right: { id: '41769', use: 'mirror image of wedge_left: the west edge slants in. Use both for a symmetrical wing or nose' },
  wedge_big_left: { id: '54384', use: 'bigger wedge_left, 3 wide x 6 deep: large wings, sails, fins' },
  wedge_big_right: { id: '54383', use: 'mirror image of wedge_big_left' },
  cheese: { id: '54200', use: '1x1 sloped cap, two plates tall, slopes down toward the facing side: brows, claws, feathers, scales, crystals, bumpers' },
  cheese_wide: { id: '85984', use: '2 wide sloped cap: sills, roof edges, plumage, bonnets' },
  curve_1x2: { id: '11477', use: 'curved cap 1 wide x 2 deep, rolls down toward the facing side: rounded backs, cheeks, car roofs, bread, waves' },
  curve_2x2: { id: '15068', use: 'curved cap 2 wide x 2 deep: bonnets, heads, cushions, shells' },
  curve_1x3: { id: '50950', use: 'long curved cap 1 wide x 3 deep: tails, wings, hulls' },
  slope_long: { id: '4286', use: 'gentle slope 1 wide x 3 deep x 1 brick: noses, necks, windscreens, low roofs' },
  slope_steep: { id: '60481', use: 'steep slope 1 wide x 2 deep x 2 bricks: spires, ears, fins, cliffs' },
  under_slope: { id: '3665', use: 'inverted slope 1 wide x 2 deep x 1 brick: only its back stud is held from below and it reaches one stud out toward the facing side. Chins, bellies, eaves, brackets, boat hulls' },
  under_slope_wide: { id: '3660', use: 'inverted slope 2 wide x 2 deep' },
  arch_3: { id: '4490', use: 'arch 3 wide x 1 brick: stands on its two ends. Windows, bridges, gates' },
  arch_4: { id: '3659', use: 'arch 4 wide x 1 brick: doorways, bridges, wheel arches' },
  round_2x2: { id: '3941', use: 'round brick 2x2, 1 brick tall: towers, trunks, legs, barrels, columns' },
  round_plate_2x2: { id: '4032a', use: 'round plate 2x2, plate height: bases, hats, lids, stacked discs' },
  round_tile_2x2: { id: '14769', use: 'smooth round tile 2x2, plate height: big eyes, clock faces, drum heads, medallions' },
  quarter_tile: { id: '25269', use: 'quarter-circle tile 1x1, plate height, round corner toward the facing side and its east: scales, petals, feathers' },
  grille: { id: '2412b', use: 'grille tile 2 wide, plate height: vents, radiators, ribs, drains' },
  cone: { id: '59900', use: 'cone 1x1, 1 brick tall: spikes, beaks pointing up, turret tips, noses, trees' },
  figure: { id: '973c01', use: 'minifigure 2 wide x 4 bricks tall: torso color, legs color2, yellow head' },
};
export const DETAIL_NAME_BY_ID: Record<PartId, string> = Object.fromEntries(Object.entries(DETAIL_PARTS).map(([k, v]) => [v.id, k]));

export const PART_BY_ID: Record<PartId, PartDef> = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** Rectangular bricks, largest area first (greedy decomposition order). */
export const RECT_BRICKS = PARTS.filter((p) => p.kind === 'brick' && p.id !== '98283').sort((a, b) => b.w * b.d - a.w * a.d || b.w - a.w);
/** Plates, largest area first (used for plate layers). */
const BACKING = new Set(['3031', '3032', '3035', '3036', '41539']);
export const BACKING_PLATES = PARTS.filter((p) => p.kind === 'plate').sort((a, b) => b.w * b.d - a.w * a.d || b.w - a.w); // all of them: flat pictures only
export const RECT_PLATES = BACKING_PLATES.filter((p) => !BACKING.has(p.id));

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
  { id: 378, name: 'Sand Green', hex: '#A0BCAC', blId: 48 },
  { id: 379, name: 'Sand Blue', hex: '#6074A1', blId: 55 },
  { id: 330, name: 'Olive Green', hex: '#77774E', blId: 155 },
  { id: 484, name: 'Dark Orange', hex: '#A95500', blId: 68 },
  { id: 191, name: 'Bright Light Orange', hex: '#F8BB3D', blId: 110 },
  { id: 84, name: 'Medium Nougat', hex: '#AA7D55', blId: 150 },
  { id: 297, name: 'Pearl Gold', hex: '#AA7F2E', blId: 115 },
  { id: 47, name: 'Trans-Clear', hex: '#E8F4FA', blId: 12, trans: true },
];

export const COLOR_BY_ID: Record<number, ColorDef> = Object.fromEntries(COLORS.map((c) => [c.id, c]));

export const colorName = (id: ColorId) => COLOR_BY_ID[id]?.name ?? `Color ${id}`;
export const partName = (id: PartId) => PART_BY_ID[id]?.name ?? `Part ${id}`;

/** Words customers use -> color id. */
export const COLOR_WORDS: [string, ColorId][] = [
  ['sand green', 378], ['mithril green', 378], ['mithril', 378], ['sage green', 378], ['sage', 378], ['mint', 378], ['pale green', 378], ['sand blue', 379], ['slate blue', 379], ['olive', 330], ['olive green', 330],
  ['off white', 15], ['off-white', 15], ['ivory', 15], ['cream', 19], ['dark orange', 484], ['rust', 484], ['copper', 484], ['amber', 191], ['nougat', 84], ['caramel', 84], ['bronze', 297], ['pearl gold', 297], ['metallic gold', 297],
  ['light bluish gray', 71], ['light gray', 71], ['light grey', 71], ['dark bluish gray', 72], ['dark gray', 72], ['dark grey', 72],
  ['dark green', 288], ['bright green', 10], ['dark red', 320], ['dark blue', 272], ['navy', 272], ['dark tan', 28],
  ['reddish brown', 70], ['medium azure', 322], ['light blue', 322], ['sky blue', 322], ['azure', 322], ['teal', 322],
  ['pink', 29], ['white', 15], ['black', 0], ['red', 4], ['blue', 1], ['yellow', 14], ['gold', 14], ['green', 2],
  ['lime', 27], ['orange', 25], ['tan', 19], ['beige', 19], ['sand', 19], ['brown', 70], ['wood', 70], ['wooden', 70],
  ['gray', 71], ['grey', 71], ['silver', 71], ['stone', 71], ['clear', 47], ['glass', 47], ['maroon', 320],
];

/**
 * Which part/colour pairs exist. parts-data.json holds every pair seen in an official set (Rebrickable's public data,
 * dated), with the last year it was seen and its element number. It is a dated record, not a supplier's stock.
 */
type Made = [lastYear: number, element?: number, price?: number];
const MADE = made.parts as unknown as Record<PartId, Record<string, Made> | undefined>;
export const PARTS_AS_OF = made.asOf, PRICED_AT = made.pricedAt;
/** Seen in a set from this year on: most likely still sold new. */
export const CURRENT_FROM = Number(made.asOf.slice(0, 4)) - 3;
// torso and legs are numbered per colour in the data, so they are not matched there
const BY_HAND: Record<PartId, number[]> = { '973c01': [15, 0, 4, 1, 14, 2, 10, 25, 19, 28, 70, 71, 72, 320, 272, 322, 288, 27, 29], '970c00': [15, 0, 4, 1, 14, 2, 10, 25, 19, 28, 70, 71, 72, 320, 272, 322, 288, 27, 29] };

export const madeRecord = (part: PartId, color: ColorId): Made | undefined => MADE[part]?.[color];
export const inRecord = (part: PartId) => !(part in BY_HAND);
export const isCurrent = (part: PartId, color: ColorId) => (madeRecord(part, color)?.[0] ?? 0) >= CURRENT_FROM || !!BY_HAND[part]?.includes(color);

// a supplier of new pieces cannot send retired ones, so the engine only builds with what the chosen supplier can have
let newOnly = false;
export function buyingNew<T>(on: boolean, run: () => T): T { const was = newOnly; newOnly = on; try { return run(); } finally { newOnly = was; } }
export const isAvailable = (part: PartId, color: ColorId): boolean => (newOnly ? isCurrent(part, color) : !!madeRecord(part, color) || !!BY_HAND[part]?.includes(color));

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
