import type { ColorId, Subject, SubjectType } from './types';
import { VoxelGrid } from './voxel';
import { battlements, box, carve, cylinder, disc, dome, paint, plinth, rect, roof } from './primitives';

/**
 * Subject recipes. Each recipe is a parameterised program over generic primitives
 * (box, cylinder, roof, dome, battlements...). Recipes are NOT stored models: every
 * parameter (size, counts, colors, features) changes the generated voxels, and recipes
 * can be composed (e.g. a house ON a turtle) by the scene composer in generate.ts.
 */

export interface Recipe {
  type: SubjectType;
  label: string;
  words: string[]; // nouns that select this recipe
  colors: Record<string, ColorId>; // role -> default color
  params: Record<string, number>;
  paramRanges: Record<string, [number, number]>;
  features: Record<string, boolean>;
  featureWords?: Record<string, string[]>;
  build: (s: Subject) => VoxelGrid;
}

const sc = (n: number, s: Subject, min = 1) => Math.max(min, Math.round(n * s.scale));
const C = (s: Subject, role: string, recipe: Recipe) => s.colors[role] ?? recipe.colors[role];
const P = (s: Subject, k: string, recipe: Recipe) => s.params[k] ?? recipe.params[k];
const F = (s: Subject, k: string, recipe: Recipe) => s.features[k] ?? recipe.features[k];

function at(fp: [number, number][], dx: number, dz: number): [number, number][] { return fp.map(([x, z]) => [x + dx, z + dz]); }

// ---------------------------------------------------------------- castle
const castle: Recipe = {
  type: 'castle', label: 'Castle', words: ['castle', 'fortress', 'fort', 'citadel', 'palace'],
  colors: { wall: 71, roof: 1, trim: 72, base: 2, gate: 70, drawbridge: 70 },
  params: { towers: 2, towerHeight: 7, wallHeight: 4, width: 12, depth: 10 },
  paramRanges: { towers: [0, 4], towerHeight: [4, 16], wallHeight: [2, 8], width: [6, 24], depth: [6, 20] },
  features: { roofs: true, battlements: true, drawbridge: false, windows: true, keep: true, gate: true },
  featureWords: { roofs: ['roof', 'roofs', 'spire', 'spires', 'cone'], battlements: ['battlement', 'battlements', 'crenellation', 'crenellations'],
    drawbridge: ['drawbridge'], windows: ['window', 'windows'], keep: ['keep'], gate: ['gate', 'door', 'entrance'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const W = sc(P(s, 'width', r), s, 6), D = sc(P(s, 'depth', r), s, 6);
    const wallH = Math.max(2, P(s, 'wallHeight', r)); const towerH = Math.max(wallH + 1, P(s, 'towerHeight', r));
    const tr = s.scale < 0.8 ? 1.5 : 2.3;
    box(g, 0, 1, 0, W, wallH, D, C(s, 'wall', r), 'wall', { hollow: true, openTop: true });
    if (F(s, 'battlements', r)) battlements(g, 0, 1 + wallH, 0, W, D, C(s, 'wall', r), 'battlements');
    const gw = W >= 10 ? 3 : 2; const gx = Math.floor((W - gw) / 2);
    if (F(s, 'gate', r) || F(s, 'drawbridge', r)) {
      carve(g, gx, 2, D - 1, gw, Math.min(3, wallH - 1), 1);
      // lintel above the gate in the gate colour (keeps wall above connected)
      if (wallH >= 4) paint(g, gx - 1, 2 + Math.min(3, wallH - 1), D - 1, gw + 2, 1, 1, C(s, 'trim', r), 'gate-lintel');
    }
    if (F(s, 'drawbridge', r)) box(g, gx, 1, D - 1, gw, 1, 4, C(s, 'drawbridge', r), 'drawbridge'); // starts inside the gateway so it is held by the wall's base
    if (F(s, 'keep', r) && W >= 8 && D >= 7) {
      const kw = Math.min(6, W - 4), kd = Math.min(4, D - 4), kx = Math.floor((W - kw) / 2);
      box(g, kx, 2, 1, kw, wallH + 1, kd, C(s, 'wall', r), 'keep', { hollow: true });
      roof(g, rect(kx, 1, kw, kd), 2 + wallH + 1, C(s, 'roof', r), 'keep-roof', 'gable');
    }
    const n = Math.max(0, Math.min(4, Math.round(P(s, 'towers', r))));
    const corners: [number, number][] = [[0, D - 1], [W - 1, D - 1], [0, 0], [W - 1, 0]];
    for (let i = 0; i < n; i++) {
      const [cx, cz] = corners[i];
      const f = `tower-${i + 1}`;
      cylinder(g, cx, 1, cz, tr, towerH, C(s, 'wall', r), f, { hollow: true });
      if (F(s, 'windows', r) && towerH >= 5) {
        const front = Math.floor(tr);
        carve(g, cx, towerH - 2, cz + front, 1, 2, 1);
        carve(g, cx, 3, cz + front, 1, 1, 1);
      }
      if (F(s, 'roofs', r)) roof(g, at(disc(tr), cx, cz), 1 + towerH, C(s, 'roof', r), `${f}-roof`, 'cone');
      else for (const [dx, dz] of disc(tr)) if ((dx + dz) % 2 === 0 && Math.abs(dx) + Math.abs(dz) >= Math.floor(tr)) g.set(cx + dx, 1 + towerH, cz + dz, C(s, 'wall', r), `${f}-merlons`);
    }
    return g;
  },
};

// ---------------------------------------------------------------- tower
const tower: Recipe = {
  type: 'tower', label: 'Tower', words: ['tower', 'lighthouse', 'turret', 'spire', 'minaret'],
  colors: { wall: 71, roof: 4, base: 2, window: 47 },
  params: { height: 10 }, paramRanges: { height: [4, 24] },
  features: { roofs: true, windows: true, battlements: false },
  featureWords: { roofs: ['roof', 'roofs', 'spire'], windows: ['window', 'windows'], battlements: ['battlement', 'battlements'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const tr = s.scale < 0.8 ? 1.5 : s.scale > 1.4 ? 3.2 : 2.3; const H = sc(P(s, 'height', r), s, 4);
    cylinder(g, 0, 1, 0, tr, H, C(s, 'wall', r), 'tower', { hollow: true });
    if (F(s, 'windows', r)) for (let y = 3; y < H; y += 3) paint(g, 0, y, Math.floor(tr), 1, 1, 1, C(s, 'window', r), 'window');
    if (F(s, 'roofs', r)) roof(g, disc(tr), 1 + H, C(s, 'roof', r), 'roof', 'cone');
    else if (F(s, 'battlements', r)) for (const [dx, dz] of disc(tr)) if ((dx + dz) % 2 === 0) g.set(dx, 1 + H, dz, C(s, 'wall', r), 'merlons');
    return g;
  },
};

// ---------------------------------------------------------------- house
const house: Recipe = {
  type: 'house', label: 'House', words: ['house', 'home', 'cottage', 'cabin', 'shop', 'store', 'building', 'barn', 'church', 'school', 'restaurant', 'cafe'],
  colors: { wall: 19, roof: 4, door: 70, window: 47, base: 10, chimney: 320 },
  params: { width: 8, depth: 6, floors: 1 }, paramRanges: { width: [4, 20], depth: [4, 16], floors: [1, 4] },
  features: { windows: true, door: true, chimney: true, roof: true },
  featureWords: { windows: ['window', 'windows'], door: ['door', 'doors'], chimney: ['chimney'], roof: ['roof', 'roofs'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const W = sc(P(s, 'width', r), s, 4), D = sc(P(s, 'depth', r), s, 4); const floors = Math.max(1, Math.round(P(s, 'floors', r)));
    const wallH = floors * 3;
    box(g, 0, 1, 0, W, wallH, D, C(s, 'wall', r), 'walls', { hollow: true });
    if (F(s, 'door', r)) paint(g, Math.floor(W / 2) - (W >= 6 ? 1 : 0), 2, D - 1, W >= 6 ? 2 : 1, 2, 1, C(s, 'door', r), 'door');
    if (F(s, 'windows', r)) for (let f = 0; f < floors; f++) {
      const y = 2 + f * 3 + (f === 0 ? 0 : 0);
      for (let x = 1; x < W - 1; x += 3) {
        const isDoorCol = f === 0 && Math.abs(x - W / 2) < 2 && F(s, 'door', r);
        if (!isDoorCol) paint(g, x, y, D - 1, 1, 2, 1, C(s, 'window', r), 'window');
        paint(g, x, y, 0, 1, 2, 1, C(s, 'window', r), 'window');
      }
      for (let z = 1; z < D - 1; z += 3) { paint(g, 0, y, z, 1, 2, 1, C(s, 'window', r), 'window'); paint(g, W - 1, y, z, 1, 2, 1, C(s, 'window', r), 'window'); }
    }
    if (F(s, 'roof', r)) {
      const top = roof(g, rect(0, 0, W, D), 1 + wallH, C(s, 'roof', r), 'roof', 'gable');
      if (F(s, 'chimney', r) && W >= 5) box(g, W - 2, 1 + wallH, 1, 1, top - wallH, 1, C(s, 'chimney', r), 'chimney');
    }
    return g;
  },
};

// ---------------------------------------------------------------- car
const car: Recipe = {
  type: 'car', label: 'Car', words: ['car', 'sports car', 'racecar', 'race car', 'truck', 'van', 'jeep', 'vehicle', 'bus', 'taxi'],
  colors: { body: 4, wheels: 0, window: 47, lights: 14 },
  params: { length: 10, width: 6 }, paramRanges: { length: [6, 20], width: [4, 10] },
  features: { spoiler: false, roof: true, lights: true },
  featureWords: { spoiler: ['spoiler', 'wing'], roof: ['roof'], lights: ['lights', 'headlights'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 6), W = sc(P(s, 'width', r), s, 4);
    for (const x of [1, L - 3]) for (const z of [0, W - 2]) box(g, x, 0, z, 2, 1, 2, C(s, 'wheels', r), 'wheels');
    box(g, 0, 1, 0, L, 1, W, C(s, 'body', r), 'chassis');
    g.plates.add(1); // thin chassis plate: lower, sleeker car
    box(g, 0, 2, 0, L, 1, W, C(s, 'body', r), 'body');
    const cw = Math.max(3, Math.round(L * 0.4)); const cx = Math.floor(L * 0.3);
    box(g, cx, 3, 1, cw, 1, W - 2, C(s, 'window', r), 'cabin-glass');
    if (F(s, 'roof', r)) box(g, cx, 4, 1, cw, 1, W - 2, C(s, 'body', r), 'cabin-roof');
    g.plates.add(4); // roof (and spoiler wing) as plates
    if (F(s, 'lights', r)) { paint(g, L - 1, 2, 0, 1, 1, 1, C(s, 'lights', r), 'lights'); paint(g, L - 1, 2, W - 1, 1, 1, 1, C(s, 'lights', r), 'lights'); }
    if (F(s, 'spoiler', r)) {
      g.set(0, 3, 1, C(s, 'wheels', r), 'spoiler'); g.set(0, 3, W - 2, C(s, 'wheels', r), 'spoiler');
      box(g, 0, 4, 0, 1, 1, W, C(s, 'body', r), 'spoiler');
    }
    return g;
  },
};

// ---------------------------------------------------------------- spaceship
const spaceship: Recipe = {
  type: 'spaceship', label: 'Spaceship', words: ['spaceship', 'space ship', 'starship', 'rocket ship', 'shuttle', 'starfighter', 'ship in space', 'ufo', 'jet', 'plane', 'airplane', 'aeroplane'],
  colors: { hull: 15, wings: 72, cockpit: 47, engines: 72, accent: 1 },
  params: { length: 14, wingspan: 4 }, paramRanges: { length: [8, 28], wingspan: [1, 8] },
  features: { wings: true, fin: true, engines: true },
  featureWords: { wings: ['wing', 'wings'], fin: ['fin', 'tail'], engines: ['engine', 'engines', 'thrusters'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 8); const Hw = Math.max(3, sc(4, s)); const z0 = 0; const ws = sc(P(s, 'wingspan', r), s);
    box(g, 0, 0, z0, L, 2, Hw, C(s, 'hull', r), 'hull');
    box(g, L, 0, z0 + 1, 2, 2, Hw - 2, C(s, 'hull', r), 'nose');
    if (F(s, 'engines', r)) box(g, -2, 0, z0, 2, 2, Hw, C(s, 'engines', r), 'engines');
    box(g, F(s, 'engines', r) ? -2 : 0, 2, z0, L - 1 + (F(s, 'engines', r) ? 2 : 0), 1, Hw, C(s, 'hull', r), 'deck');
    box(g, L - 1, 2, z0 + 1, 3, 1, Hw - 2, C(s, 'hull', r), 'deck'); // deck runs over the nose so it is held from above
    paint(g, 0, 2, z0, L - 1, 1, 1, C(s, 'accent', r), 'stripe');
    if (F(s, 'wings', r)) {
      // thin wings: two plate courses. The lower one passes right through the hull (held by it), the upper one
      // covers the overhanging halves so their seams are bridged.
      const wl = Math.max(3, Math.round(L * 0.5));
      box(g, 1, 2, z0 - ws, wl, 1, Hw + 2 * ws, C(s, 'wings', r), 'wings');
      box(g, 1, 3, z0 - ws, wl, 1, ws, C(s, 'wings', r), 'wings');
      box(g, 1, 3, z0 + Hw, wl, 1, ws, C(s, 'wings', r), 'wings');
    }
    g.plates.add(2); g.plates.add(3); // deck, wings and canopy base are plates: a flatter, sleeker ship
    box(g, L - 5, 3, z0 + 1, 3, 1, Hw - 2, C(s, 'cockpit', r), 'cockpit');
    if (F(s, 'fin', r)) box(g, 0, 3, z0 + Math.floor(Hw / 2), 2, 2, 1, C(s, 'accent', r), 'fin');
    return g;
  },
};

// ---------------------------------------------------------------- turtle
const turtle: Recipe = {
  type: 'turtle', label: 'Turtle', words: ['turtle', 'tortoise'],
  colors: { shell: 2, body: 10, eyes: 0, hat: 4 },
  params: { length: 8 }, paramRanges: { length: [5, 16] },
  features: { hat: false },
  featureWords: { hat: ['hat', 'cap'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 5); const Wd = Math.max(4, Math.round(L * 0.75)); const c = Math.floor(Wd / 2);
    for (const x of [0, L - 2]) for (const z of [0, Wd - 2]) box(g, x, 0, z, 2, 1, 2, C(s, 'body', r), 'legs');
    box(g, -1, 1, 0, L + 3, 1, Wd, C(s, 'body', r), 'plastron');
    dome(g, (L - 1) / 2, 2, (Wd - 1) / 2, L / 2, Wd / 2, Math.max(2, sc(3, s)), C(s, 'shell', r), 'shell');
    box(g, L, 2, c - 1, 2, 1, 2, C(s, 'body', r), 'head');
    box(g, L, 3, c - 1, 2, 1, 2, C(s, 'body', r), 'head');
    paint(g, L + 1, 3, c - 1, 1, 1, 1, C(s, 'eyes', r), 'eyes'); paint(g, L + 1, 3, c, 1, 1, 1, C(s, 'eyes', r), 'eyes');
    if (F(s, 'hat', r)) { box(g, L, 4, c - 1, 2, 1, 2, C(s, 'hat', r), 'hat'); g.set(L, 5, c - 1, C(s, 'hat', r), 'hat'); }
    return g;
  },
};

// ---------------------------------------------------------------- tree
const tree: Recipe = {
  type: 'tree', label: 'Tree', words: ['tree', 'trees', 'oak', 'forest'],
  colors: { trunk: 70, leaves: 2, base: 10 },
  params: { height: 5 }, paramRanges: { height: [2, 12] },
  features: {},
  build(s) {
    const r = this; const g = new VoxelGrid();
    const H = sc(P(s, 'height', r), s, 2); const R = Math.max(2, sc(3, s));
    box(g, 0, 1, 0, 2, H, 2, C(s, 'trunk', r), 'trunk');
    dome(g, 0.5, 1 + H, 0.5, R, R, Math.max(2, R), C(s, 'leaves', r), 'leaves');
    box(g, 0, 1 + H, 0, 2, 1, 2, C(s, 'leaves', r), 'leaves');
    return g;
  },
};

// ---------------------------------------------------------------- boat
const boat: Recipe = {
  type: 'boat', label: 'Boat', words: ['boat', 'sailboat', 'ship', 'yacht', 'pirate ship', 'sailing ship'],
  colors: { hull: 70, deck: 19, sail: 15, cabin: 15, mast: 70 },
  params: { length: 12 }, paramRanges: { length: [6, 24] },
  features: { sail: true, cabin: true },
  featureWords: { sail: ['sail', 'sails', 'mast'], cabin: ['cabin'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 6); const W = Math.max(4, Math.round(L * 0.42));
    box(g, 1, 0, 0, L - 1, 1, W, C(s, 'hull', r), 'hull');
    box(g, 0, 1, 0, L, 1, W, C(s, 'hull', r), 'hull');
    box(g, L, 1, 1, 1, 1, W - 2, C(s, 'hull', r), 'bow');
    box(g, 0, 2, 0, L, 1, W, C(s, 'deck', r), 'deck');
    for (let x = 0; x < L; x++) { g.set(x, 3, 0, C(s, 'hull', r), 'rail'); g.set(x, 3, W - 1, C(s, 'hull', r), 'rail'); }
    if (F(s, 'cabin', r)) box(g, 1, 3, 1, Math.max(2, Math.round(L * 0.25)), 2, W - 2, C(s, 'cabin', r), 'cabin');
    if (F(s, 'sail', r)) {
      const mx = Math.round(L * 0.55); const mz = Math.floor(W / 2); const mh = Math.max(5, Math.round(L * 0.7));
      box(g, mx, 3, mz, 1, mh, 1, C(s, 'mast', r), 'mast');
      for (let y = 4; y < 3 + mh - 1; y++) {
        const len = Math.max(1, Math.round(((3 + mh - y) / mh) * L * 0.4));
        box(g, mx, y, mz, len, 1, 1, C(s, 'sail', r), 'sail');
      }
    }
    return g;
  },
};

// ---------------------------------------------------------------- bridge
const bridge: Recipe = {
  type: 'bridge', label: 'Bridge', words: ['bridge', 'viaduct', 'overpass'],
  colors: { deck: 72, piers: 71, rail: 4 },
  params: { length: 16, height: 4 }, paramRanges: { length: [8, 32], height: [2, 10] },
  features: { rails: true },
  featureWords: { rails: ['rail', 'rails', 'railing', 'railings'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 8); const H = Math.max(2, P(s, 'height', r)); const W = Math.max(4, sc(4, s));
    for (const x of [0, Math.floor(L / 2) - 1, L - 2]) box(g, x, 0, 0, 2, H, W, C(s, 'piers', r), 'piers');
    // two deck layers in running bond: a single layer cannot join across a seam between piers
    box(g, -1, H, 0, L + 2, 2, W, C(s, 'deck', r), 'deck');
    if (F(s, 'rails', r)) for (let x = -1; x < L + 1; x += 2) { g.set(x, H + 2, 0, C(s, 'rail', r), 'rail'); g.set(x, H + 2, W - 1, C(s, 'rail', r), 'rail'); }
    return g;
  },
};

// ---------------------------------------------------------------- stadium
const stadium: Recipe = {
  type: 'stadium', label: 'Stadium', words: ['stadium', 'arena', 'soccer field', 'football field', 'pitch', 'ballpark', 'colosseum'],
  colors: { base: 72, field: 10, stands: 71, lines: 15, accent: 1 },
  params: { tiers: 3, width: 14, depth: 9 }, paramRanges: { tiers: [1, 6], width: [8, 30], depth: [6, 20] },
  features: { goals: true },
  featureWords: { goals: ['goal', 'goals', 'nets'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const W = sc(P(s, 'width', r), s, 8), D = sc(P(s, 'depth', r), s, 6); const T = Math.max(1, Math.round(P(s, 'tiers', r)));
    box(g, 0, 1, 0, W, 1, D, C(s, 'field', r), 'field');
    paint(g, Math.floor(W / 2), 1, 0, 1, 1, D, C(s, 'lines', r), 'lines');
    for (let i = 1; i <= T; i++) {
      const col = i === T ? C(s, 'accent', r) : C(s, 'stands', r);
      for (const [x, z] of rect(-i, -i, W + 2 * i, D + 2 * i)) {
        if (x > -i && x < W + i - 1 && z > -i && z < D + i - 1) continue;
        for (let y = 1; y <= i; y++) g.set(x, y, z, y === i ? col : C(s, 'stands', r), `stands-${i}`);
      }
    }
    if (F(s, 'goals', r)) {
      const c = Math.floor(D / 2);
      for (const x of [0, W - 1]) { g.set(x, 2, c - 1, C(s, 'lines', r), 'goal'); g.set(x, 2, c + 1, C(s, 'lines', r), 'goal'); box(g, x, 3, c - 1, 1, 1, 3, C(s, 'lines', r), 'goal'); }
    }
    return g;
  },
};

// ---------------------------------------------------------------- robot
const robot: Recipe = {
  type: 'robot', label: 'Robot', words: ['robot', 'mech', 'android', 'droid'],
  colors: { body: 71, limbs: 72, eyes: 1, accent: 4 },
  params: { height: 1 }, paramRanges: { height: [1, 1] },
  features: { antenna: true },
  featureWords: { antenna: ['antenna'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const k = s.scale; const W = Math.max(4, Math.round(6 * k)); const legH = Math.max(2, Math.round(3 * k)); const torsoH = Math.max(2, Math.round(3 * k));
    box(g, 1, 0, 0, 2, legH, 2, C(s, 'limbs', r), 'legs'); box(g, W - 3, 0, 0, 2, legH, 2, C(s, 'limbs', r), 'legs');
    box(g, 1, legH, 0, W - 2, torsoH, 2, C(s, 'body', r), 'torso');
    box(g, 0, legH + torsoH, 0, W, 1, 2, C(s, 'body', r), 'shoulders');
    box(g, 0, legH, 0, 1, torsoH, 2, C(s, 'limbs', r), 'arms'); box(g, W - 1, legH, 0, 1, torsoH, 2, C(s, 'limbs', r), 'arms');
    paint(g, Math.floor(W / 2) - 1, legH + 1, 1, 2, 1, 1, C(s, 'accent', r), 'chest');
    const hx = Math.floor(W / 2) - 1;
    box(g, hx - (W >= 6 ? 0 : 0), legH + torsoH + 1, 0, 2, 2, 2, C(s, 'body', r), 'head');
    paint(g, hx, legH + torsoH + 2, 1, 1, 1, 1, C(s, 'eyes', r), 'eyes'); paint(g, hx + 1, legH + torsoH + 2, 1, 1, 1, 1, C(s, 'eyes', r), 'eyes');
    if (F(s, 'antenna', r)) g.set(hx, legH + torsoH + 3, 0, C(s, 'accent', r), 'antenna');
    return g;
  },
};

// ---------------------------------------------------------------- wall
const wall: Recipe = {
  type: 'wall', label: 'Wall', words: ['wall', 'fence', 'rampart'],
  colors: { wall: 71, base: 2 },
  params: { length: 12, height: 4 }, paramRanges: { length: [4, 32], height: [1, 10] },
  features: { battlements: true },
  featureWords: { battlements: ['battlement', 'battlements'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 4); const H = Math.max(1, P(s, 'height', r));
    box(g, 0, 1, 0, L, H, 2, C(s, 'wall', r), 'wall');
    if (F(s, 'battlements', r)) for (let x = 0; x < L; x += 2) box(g, x, H + 1, 0, 1, 1, 2, C(s, 'wall', r), 'battlements');
    return g;
  },
};

// ---------------------------------------------------------------- pyramid
const pyramid: Recipe = {
  type: 'pyramid', label: 'Pyramid', words: ['pyramid', 'ziggurat', 'temple'],
  colors: { stone: 19, base: 28 },
  params: { width: 10 }, paramRanges: { width: [4, 24] },
  features: { smooth: true },
  featureWords: { smooth: ['smooth', 'slopes'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const W = sc(P(s, 'width', r), s, 4);
    if (F(s, 'smooth', r)) roof(g, rect(0, 0, W, W), 1, C(s, 'stone', r), 'pyramid', 'hip');
    else for (let i = 0; 2 * i < W; i++) box(g, i, 1 + i, i, W - 2 * i, 1, W - 2 * i, C(s, 'stone', r), 'pyramid');
    return g;
  },
};

// ---------------------------------------------------------------- dog
const dog: Recipe = {
  type: 'dog', label: 'Dog', words: ['dog', 'puppy', 'cat', 'kitten', 'pet', 'fox'],
  colors: { body: 70, ears: 0, nose: 0, collar: 4 },
  params: { length: 8 }, paramRanges: { length: [5, 14] },
  features: { collar: true, tail: true },
  featureWords: { collar: ['collar'], tail: ['tail'] },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const L = sc(P(s, 'length', r), s, 5); const W = Math.max(3, Math.round(L * 0.45));
    for (const x of [0, L - 2]) for (const z of [0, W - 1]) box(g, x, 0, z, 2, 2, 1, C(s, 'body', r), 'legs');
    box(g, 0, 2, 0, L, 2, W, C(s, 'body', r), 'body');
    const hz = Math.floor((W - 3) / 2) + 0;
    box(g, L - 2, 4, hz, 3, 2, Math.min(3, W), C(s, 'body', r), 'head');
    g.set(L, 5, hz + (W >= 3 ? 1 : 0), C(s, 'nose', r), 'nose');
    g.set(L - 2, 6, hz, C(s, 'ears', r), 'ears'); g.set(L - 2, 6, hz + Math.min(3, W) - 1, C(s, 'ears', r), 'ears');
    if (F(s, 'collar', r)) paint(g, L - 2, 4, hz, 1, 1, Math.min(3, W), C(s, 'collar', r), 'collar');
    if (F(s, 'tail', r)) { g.set(0, 4, Math.floor(W / 2), C(s, 'body', r), 'tail'); g.set(0, 5, Math.floor(W / 2), C(s, 'body', r), 'tail'); }
    return g;
  },
};

// ---------------------------------------------------------------- heart
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const heart: Recipe = {
  type: 'heart', label: 'Heart', words: ['heart', 'love', 'valentine', 'anniversary'],
  colors: { heart: 4, stand: 15 },
  params: {}, paramRanges: {},
  features: { stand: true },
  build(s) {
    const r = this; const g = new VoxelGrid();
    const k = Math.max(1, Math.round(s.scale * 1.4));
    const rows = HEART.length;
    const mid = Math.floor((HEART[0].length * k) / 2);
    box(g, mid - 1, 0, 0, 3, 1, 2, C(s, 'stand', r), 'stand');
    HEART.forEach((row, i) => {
      for (let j = 0; j < row.length; j++) if (row[j] === 'X')
        for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) box(g, j * k + a, 1 + (rows - 1 - i) * k + b, 0, 1, 1, 2, C(s, 'heart', r), 'heart');
    });
    return g;
  },
};

// ---------------------------------------------------------------- sign / initials
const FONT: Record<string, string[]> = {
  A: ['XXX', 'X.X', 'XXX', 'X.X', 'X.X'], B: ['XX.', 'X.X', 'XXX', 'X.X', 'XXX'], C: ['XXX', 'X..', 'X..', 'X..', 'XXX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XXX'], E: ['XXX', 'X..', 'XXX', 'X..', 'XXX'], F: ['XXX', 'X..', 'XXX', 'X..', 'X..'],
  G: ['XXX', 'X..', 'X.X', 'X.X', 'XXX'], H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'], I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  J: ['..X', '..X', '..X', 'X.X', 'XXX'], K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'], L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  M: ['XXX', 'XXX', 'X.X', 'X.X', 'X.X'], N: ['XXX', 'X.X', 'X.X', 'X.X', 'X.X'], O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  P: ['XXX', 'X.X', 'XXX', 'X..', 'X..'], Q: ['XXX', 'X.X', 'X.X', 'XXX', '..X'], R: ['XXX', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['XXX', 'X..', 'XXX', '..X', 'XXX'], T: ['XXX', '.X.', '.X.', '.X.', '.X.'], U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
  V: ['X.X', 'X.X', 'X.X', 'XXX', '.X.'], W: ['X.X', 'X.X', 'X.X', 'XXX', 'XXX'], X: ['X.X', 'XXX', '.X.', 'XXX', 'X.X'],
  Y: ['X.X', 'X.X', 'XXX', '.X.', '.X.'], Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  '0': ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'], '1': ['XX.', '.X.', '.X.', '.X.', 'XXX'], '2': ['XXX', '..X', 'XXX', 'X..', 'XXX'],
  '3': ['XXX', '..X', 'XXX', '..X', 'XXX'], '4': ['X.X', 'X.X', 'XXX', '..X', '..X'], '5': ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  '6': ['XXX', 'X..', 'XXX', 'X.X', 'XXX'], '7': ['XXX', '..X', '..X', '..X', '..X'], '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XXX'], '&': ['.X.', 'X.X', '.X.', 'X.X', 'XXX'], '+': ['...', '.X.', 'XXX', '.X.', '...'],
  '♥': ['X.X', 'XXX', 'XXX', '.X.', '...'],
};
// Note: X and Z glyphs contain diagonal steps; they are stud-connected via the base and row merges.
const sign: Recipe = {
  type: 'sign', label: 'Name sign', words: ['sign', 'initials', 'letters', 'name', 'nameplate', 'word', 'text'],
  colors: { letters: 1, base: 15 },
  params: {}, paramRanges: {},
  features: {},
  build(s) {
    const r = this; const g = new VoxelGrid();
    const text = (s.text ?? 'HI').toUpperCase().slice(0, 10);
    let x = 0;
    const glyphs = [...text].map((ch) => FONT[ch] ?? (ch === ' ' ? null : FONT['+']));
    const width = glyphs.reduce((a, gl) => a + (gl ? 4 : 2), 0) - 1;
    // continuous two-layer base bar (running bond) so separate letters are tied together
    box(g, 0, 0, 0, width, 1, 2, C(s, 'base', r), 'base');
    box(g, 0, 1, 0, width, 1, 2, C(s, 'base', r), 'base');
    for (const gl of glyphs) {
      if (!gl) { x += 2; continue; }
      gl.forEach((row, i) => { for (let j = 0; j < 3; j++) if (row[j] === 'X') box(g, x + j, 2 + (4 - i), 0, 1, 1, 2, C(s, 'letters', r), 'letters'); });
      x += 4;
    }
    return g;
  },
};

export const RECIPES: Recipe[] = [castle, tower, house, car, spaceship, turtle, tree, boat, bridge, stadium, robot, wall, pyramid, dog, heart, sign];
export const RECIPE_BY_TYPE = Object.fromEntries(RECIPES.map((r) => [r.type, r])) as Record<SubjectType, Recipe>;

export function buildSubject(s: Subject): VoxelGrid {
  const r = RECIPE_BY_TYPE[s.type];
  const g = r.build.call(r, s);
  if (r.colors.base !== undefined) plinth(g, s.colors.base ?? r.colors.base, r.type === 'heart' ? 'stand' : 'base');
  g.normalize();
  return g;
}
