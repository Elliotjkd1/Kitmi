import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { critique, responseToIntent } from './designer';
import { generateDesign, type DesignResult } from './generate';
import { emptyInventory } from './inventory';
import { DEFAULT_PRICING } from './pricing';
import type { InventoryMode } from './types';

const rel = (o: object) => ({ op: 'relief', points: [], r: 0, y: 0, h: 1, color: 'Black', label: 'shape', ...o }) as never;
const make = (ops: never[], over = {}, inv = emptyInventory()) => generateDesign(responseToIntent({ title: 'T', plan: { kind: 'emblem' } as never, ops, ...over }, null).intent!, inv, DEFAULT_PRICING);
const whole = (r: DesignResult) => { expect(r.validation.componentCount).toBe(1); expect(r.validation.geometryVerified).toBe(true); expect(r.script.loosePartsRemoved).toEqual([]); };
const crest = JSON.parse(readFileSync('scripts/fixtures/emblem.json', 'utf8'));
const tub = (n: number, parts: string[], colors: number[]) => ({ ...emptyInventory(), loose: parts.flatMap((part) => colors.map((color) => ({ part, color, qty: n }))) });
const PLATES = ['3024', '3023', '3623', '3710', '3666', '3460', '3022', '3021', '3020', '3795', '3034'];

describe('flat pictures hold together', () => {
  it.each([24, 28, 31, 32, 36, 40, 44])('square, disc and diamond, %i studs', (n) => {
    for (const r of [make([rel({ points: [0, 0, n, 0, n, n, 0, n], h: 2 })]), make([rel({ r: n / 2, h: 2 })]), make([rel({ points: [n / 2, 0, n, n / 2, n / 2, n, 0, n / 2], h: 2 })])]) { whole(r); expect(r.script.reliefMismatch).toBeLessThan(0.08); }
  }, 20000);
  it.each([10, 13, 16, 19, 22])('a layered emblem on a disc of radius %i', (n) => {
    whole(make([rel({ r: n, h: 2 }), rel({ r: n - 2, y: 2, color: 'White' }), rel({ points: [-n / 2, -n / 2, n / 2, -n / 2, 0, n / 2], y: 3 }), rel({ r: 2, y: 4, color: 'Red' })]));
  }, 20000);
  it.each([2, 3, 4])('a ring %i studs wide, on a backing', (w) => {
    whole(make([rel({ r: 17, h: 2 }), rel({ r: 16, y: 2, w, hollow: true, color: 'White' })]));
  }, 20000);
  it.each([4, 5])('a ring %i studs wide on its own', (w) => { whole(make([rel({ r: 16, h: 2, w, hollow: true })])); }, 20000);
  it('a ring too thin to stand alone is reported, with the fix', () => {
    expect(critique(make([rel({ r: 16, h: 2, w: 3, hollow: true })])).join(' ')).toMatch(/separate assemblies[\s\S]*backing shape/);
  }, 20000);
});

describe('flat pictures from your own bricks', () => {
  it('uses them before buying', () => {
    const r = make([rel({ points: [0, 0, 32, 0, 32, 32, 0, 32], h: 2 })], { mode: 'hybrid' }, tub(900, ['3020'], [0]));
    whole(r); expect(r.quotes.missing.pieces).toBeLessThan(r.pieces * 0.2); // only the ends that 2 x 4 plates cannot fill
  }, 20000);
  it.each(['hybrid', 'owned'] as InventoryMode[])('a crest, %s, stays one build and inside the stock', (mode) => {
    const r = generateDesign(responseToIntent({ ...crest, mode }, null).intent!, tub(900, [...PLATES, '98138'], [0, 15, 378]), DEFAULT_PRICING);
    whole(r); expect(r.validation.inventoryVerified).toBe(true);
    if (mode === 'hybrid') expect(r.quotes.missing.pieces).toBeLessThan(r.pieces / 2);
  }, 20000);
  it('a small stock is never exceeded', () => {
    const r = make([rel({ r: 18, h: 2 })], { mode: 'hybrid' }, tub(9, PLATES, [0]));
    whole(r); expect(r.validation.inventoryVerified).toBe(true);
  }, 20000);
});

describe('flat drawing stays out of other models', () => {
  const box = { op: 'box', x: 0, y: 0, z: 0, w: 12, h: 6, d: 8, hollow: true, color: 'White', label: 'walls' } as never;
  it('a relief shape on a house is refused and the house is unchanged', () => {
    const a = make([box], { plan: { kind: 'building' } }), b = make([box, rel({ points: [0, 8, 4, 8, 4, 12, 0, 12], label: 'path' })], { plan: { kind: 'building' } });
    expect(b.pieces).toBe(a.pieces); expect(b.dims).toEqual(a.dims);
    expect(b.script.issues[0].message).toMatch(/flat pictures/);
  });
  it('a tall part cannot be buried under a plate', () => {
    const r = make([rel({ points: [0, 0, 24, 0, 24, 24, 0, 24], h: 1 }), { op: 'part', part: 'cone', x: 8, y: 1, z: 8, color: 'Red', label: 'cone' } as never, rel({ points: [4, 4, 16, 4, 16, 16, 4, 16], y: 1, h: 2 })]);
    const cone = r.placements.find((p) => p.part === '59900');
    if (cone) expect(r.placements.some((p) => p.y === cone.y + 1 && p.x <= cone.x && p.x + p.w > cone.x && p.z <= cone.z && p.z + p.d > cone.z)).toBe(false);
    expect(r.validation.geometryVerified).toBe(true);
  });
});

describe('nothing is lost and nothing freezes', () => {
  const timed = (f: () => DesignResult) => { const t = performance.now(), r = f(); expect(performance.now() - t).toBeLessThan(8000); return r; }; // about 1 s alone; generous for a busy computer
  const wing = (m: number) => rel({ points: [m * 2, -4, m * 21, -10, m * 21, -6, m * 2, 2], y: 3, color: 'Red', label: 'wing' });
  it('wing tips past the backing get hidden backing of their own', () => {
    whole(timed(() => make([rel({ r: 18, h: 2 }), rel({ r: 16, y: 2, color: 'White' }), wing(1), wing(-1)])));
  }, 20000);
  it.each(['market', 'hybrid'])('corners that hang off a disc, %s', (mode) => {
    const r = timed(() => make([rel({ r: 14, h: 2 }), rel({ r: 12, y: 2, color: 'White' }), rel({ points: [-12, -12, 12, -12, 0, 14], y: 3 })], { mode }, tub(7, PLATES, [0])));
    whole(r); expect(r.validation.inventoryVerified).toBe(true);
  }, 20000);
  it.each([[16, 16], [20, 14], [32, 24]])('a %i x %i house on a base is one build', (w, d) => {
    const r = timed(() => make([{ op: 'base', w: 2, color: 'Green', label: 'base' }, { op: 'box', x: 0, y: 0, z: 0, w, h: 8, d, hollow: true, color: 'White', label: 'walls' }, { op: 'part', part: 'door', x: 4, y: 0, z: d - 1, color: 'Red', label: 'door' }] as never[], { plan: { kind: 'building' } }));
    whole(r);
  }, 20000);
});
