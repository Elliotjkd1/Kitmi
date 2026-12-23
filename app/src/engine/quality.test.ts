import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IDEAS, buildIdea } from '../lib/ideas';
import { critique, critiqueChange, responseToIntent, revisionNotes } from './designer';
import { generateDesign } from './generate';
import { emptyInventory } from './inventory';
import { DEFAULT_PRICING } from './pricing';
import { designColors } from './recolor';
import { letterMap, measure, qualityReport } from './quality';
import { buildRelief, circlePts } from './relief';
import { PART_BY_ID } from './catalog';
import type { BuildOp } from './types';

const op = (o: Partial<BuildOp>): BuildOp => ({ op: 'box', x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, x2: 0, z2: 0, r: 0, color: 'Red', color2: '', part: '', style: '', hollow: false, label: 'part', ...o });
const answer = (ops: BuildOp[], plan = {}, over = {}) => generateDesign({ ...responseToIntent({ title: 'T', ops, plan, ...over }, null).intent! }, emptyInventory(), DEFAULT_PRICING);
const crest = () => generateDesign(responseToIntent(JSON.parse(readFileSync('scripts/fixtures/emblem.json', 'utf8')), null).intent!, emptyInventory(), DEFAULT_PRICING);

describe('flat pictures', () => {
  it('a crest is one connected build with real wedge plates along its edges', () => {
    const r = crest();
    expect(r.script.issues).toEqual([]);
    expect(r.validation.componentCount).toBe(1);
    expect(r.validation.geometryVerified).toBe(true);
    expect(r.placements.filter((p) => PART_BY_ID[p.part].name.startsWith('Wedge')).length).toBeGreaterThan(20);
    expect(r.dims.hUnits).toBeLessThan(2.4);
    expect(qualityReport(r)).toEqual([]);
  });
  it('wedges follow a slanted edge better than whole studs', () => {
    const tri = [{ y: 0, layers: 1, color: 15, feature: 'a', op: 0, outlines: [[[0, 0], [12, 0], [0, 12]] as [number, number][]] }];
    expect(buildRelief(tri).mismatch).toBeLessThan(buildRelief(tri, false).mismatch * 0.5);
    const disc = [{ y: 0, layers: 1, color: 15, feature: 'a', op: 0, outlines: [circlePts(8, 8, 8)] }];
    expect(buildRelief(disc).mismatch).toBeLessThan(buildRelief(disc, false).mismatch);
  });
  it('bad outlines are reported, not built', () => {
    const r = answer([op({ op: 'box', w: 4, d: 4 }), op({ op: 'relief', points: [1, 2, Number.NaN], label: 'broken' })], { kind: 'emblem' });
    expect(r.script.issues.some((i) => /three points/.test(i.message))).toBe(true);
  });
  it('only-my-bricks pictures do not ask for wedges', () => {
    const r = answer([op({ op: 'relief', points: [0, 0, 12, 0, 0, 12], h: 2, label: 'tri' })], {}, { mode: 'owned' });
    expect(r.validation.geometryVerified).toBe(true);
  });
});

describe('the house standard', () => {
  // two early examples are honestly too plain for it: one kind of special part in the red panda, 95% plain bricks in the rabbit
  const PLAIN = ['redpandalog', 'rabbit'];
  it.each(IDEAS)('judges the saved design "$id"', (i) => { expect(qualityReport(buildIdea(i)).length > 0, JSON.stringify(measure(buildIdea(i)))).toBe(PLAIN.includes(i.id)); });
  it('stacked blocks do not pass, and the reasons say what to do', () => {
    const r = answer([op({ w: 14, h: 12, d: 10, hollow: true, label: 'body' }), op({ x: 3, y: 12, z: 3, w: 6, h: 4, d: 6, label: 'head' })]);
    expect(critique(r).join(' ')).toMatch(/Too plain/);
    expect(critique(r).join(' ')).toMatch(/empty one-colour wall/);
  });
  it('a standing block statue is not accepted as an emblem', () => {
    expect(critique(answer([op({ w: 14, h: 12, d: 2 })], { kind: 'emblem', landmarks: ['hooked beak'] })).join(' ')).toMatch(/flat picture[\s\S]*hooked beak/);
  });
  it('the designer gets a picture in letters with its revision', () => {
    const r = crest(), rows = letterMap(r).split('\n').slice(1, 1 + r.dims.d);
    expect(rows).toHaveLength(r.dims.d);
    expect(new Set(rows.map((x) => x.length))).toEqual(new Set([r.dims.w]));
    expect(revisionNotes(r, ['x'])).toMatch(/Sand Green/);
  });
});

describe('the standard asks only for what can be fixed', () => {
  const four = [1, 7, 13, 19].map((x) => op({ op: 'part', part: 'window_large', x, y: 2, z: 13, color: 'White', label: 'window' }));
  it('walls inside a closed room are not judged', () => {
    const room = answer([op({ w: 26, h: 8, d: 14, hollow: true, label: 'hall' }), ...four]);
    expect(measure(room).flat.cells).toBeLessThanOrEqual(26 * 8);
    const front = answer([op({ w: 26, h: 8, d: 14, hollow: true, label: 'hall' }), op({ op: 'paint', w: 26, h: 8, d: 1, color: 'Blue', label: 'north wall inside' }), ...four]);
    expect(measure(front).flat.feature).not.toMatch(/north/);
  });
  it('plurals match their labels', () => {
    const r = answer([op({ w: 8, h: 8, d: 8, label: 'left eye' }), op({ x: 8, w: 8, h: 8, d: 8, label: 'house leaf' }), op({ x: 16, w: 8, h: 8, d: 8, label: 'wave axe' })], { landmarks: ['two eyes', 'houses', 'leaves', 'waves', 'axes', 'long beak'] });
    expect(measure(r).missing).toEqual(['long beak']);
  });
  it('a crest on a "field" is not a lawn', () => {
    const j = JSON.parse(readFileSync('scripts/fixtures/emblem.json', 'utf8')); j.ops[0].label = 'mithril green field';
    expect(critique(generateDesign(responseToIntent(j, null).intent!, emptyInventory(), DEFAULT_PRICING))).toEqual([]);
  });
  it('the designer hears about a colour that is not sold, and it can still be picked in Tweak', () => {
    const r = answer([op({ w: 8, h: 4, d: 8, color: 'Pearl Gold', label: 'crown' })]);
    expect(critique(r).join(' ')).toMatch(/Pearl Gold is not sold/);
    expect(designColors(r.intent, r.placements, r.substitutions)).toContain(297);
  });
  it('a change is judged only on what it changed', () => {
    const plain = [op({ w: 14, h: 12, d: 10, hollow: true, label: 'body' })];
    const before = answer(plain), after = answer([...plain, op({ op: 'paint', x: 4, y: 0, z: 9, w: 4, h: 5, d: 1, color: 'Blue', label: 'door' })]);
    expect(critique(after).length).toBeGreaterThan(0);
    expect(critiqueChange(after, before)).toEqual([]);
  });
});
