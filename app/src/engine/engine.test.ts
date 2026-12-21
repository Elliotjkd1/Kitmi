import { describe, expect, it } from 'vitest';
import { generateDesign } from './generate';
import { DEFAULT_PRICING, buildBom, quote } from './pricing';
import { effectiveStock, emptyInventory, exportBrickLinkXml, importBrickLinkXml, importCsv, SAMPLE_SET_BY_NUM } from './inventory';
import { decompose } from './decompose';
import { components, connectionGraph, validate } from './validate';
import { verifySteps } from './instructions';
import { VoxelGrid } from './voxel';
import { PART_BY_ID } from './catalog';
import { buildScript } from './script';
import { tudorExample } from './samples';
import { DESIGN_SCHEMA, buildDesignerMessage, critique, responseToIntent } from './designer';
import type { BuildOp, DesignIntent, Inventory, Placement } from './types';

const cfg = DEFAULT_PRICING;
const invWith = (...setNums: string[]): Inventory => ({ sets: setNums.map((n) => ({ ...SAMPLE_SET_BY_NUM[n], copies: 1 })), loose: [], adjustments: [] });
const op = (o: Partial<BuildOp>): BuildOp => ({ op: 'box', x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, x2: 0, z2: 0, r: 0, color: 'Red', style: '', hollow: false, label: 'part', ...o });
const design = (ops: BuildOp[], extra: Partial<DesignIntent> = {}): DesignIntent => ({ title: 'Test', script: { title: 'Test', summary: '', ops }, mode: 'market', allowColorSubstitution: true, partSize: 'small', notes: [], ...extra });
const tudor = (extra: Partial<DesignIntent> = {}) => ({ ...tudorExample(), ...extra });

/** Shared consistency checks for any result: parts list, steps and model all agree. */
function assertConsistent(r: ReturnType<typeof generateDesign>) {
  const bomTotal = r.bom.reduce((a, l) => a + l.qty, 0);
  expect(bomTotal).toBe(r.placements.length);
  for (const l of r.bom) {
    expect(l.owned + l.missing).toBe(l.qty);
    expect(r.placements.filter((p) => p.part === l.part && p.color === l.color).length).toBe(l.qty);
  }
  expect(verifySteps(r.placements, r.steps).ok).toBe(true);
  expect(r.validation.geometryVerified).toBe(true);
  expect(new Set(r.placements.map((p) => p.uid)).size).toBe(r.placements.length);
}

describe('example Tudor cottage (hand-written script)', () => {
  const r = generateDesign(tudor(), emptyInventory(), cfg);
  it('is one connected, valid build of realistic size', () => {
    expect(r.validation.floatingCount).toBe(0);
    expect(r.validation.componentCount).toBe(1);
    expect(r.placements.length).toBeGreaterThan(400);
    expect(r.placements.length).toBeLessThan(900);
    assertConsistent(r);
  });
  it('uses small parts: no brick longer than 4 studs', () => {
    for (const p of r.placements) if (PART_BY_ID[p.part].kind === 'brick') expect(Math.max(p.w, p.d)).toBeLessThanOrEqual(4);
  });
  it('sits on a two-layer plate base', () => {
    const base = r.placements.filter((p) => p.feature === 'base');
    expect(base.length).toBeGreaterThan(0);
    expect(base.every((p) => PART_BY_ID[p.part].kind === 'plate')).toBe(true);
    expect(new Set(base.map((p) => p.y))).toEqual(new Set([0, 1]));
  });
  it('allowing long bricks gives fewer, bigger pieces', () => {
    const mixed = generateDesign(tudor({ partSize: 'mixed' }), emptyInventory(), cfg);
    expect(mixed.placements.length).toBeLessThan(r.placements.length);
  });
  it('parts cost per piece is in a realistic range', () => {
    const perPiece = r.quotes.kit.partsCost / r.placements.length;
    expect(perPiece).toBeGreaterThan(0.03);
    expect(perPiece).toBeLessThan(0.2);
  });
});

describe('build scripts are untrusted and checked', () => {
  it('skips unknown colours and operations, and reports them', () => {
    const b = buildScript({ title: '', summary: '', ops: [op({ w: 4, d: 4 }), op({ color: 'Plaid', label: 'odd' }), op({ op: 'teleport' as BuildOp['op'], label: 'magic' })] });
    expect(b.issues.map((i) => i.label)).toEqual(['odd', 'magic']);
    expect(b.grid.size).toBe(16);
  });
  it('clamps absurd sizes', () => {
    const b = buildScript({ title: '', summary: '', ops: [op({ w: 1e9, h: 1e9, d: 1 })] });
    const bb = b.grid.bounds();
    expect(bb.maxX + 1).toBeLessThanOrEqual(64);
    expect(bb.maxY + 1).toBeLessThanOrEqual(60);
  });
  it('removes and reports cells that would float', () => {
    const b = buildScript({ title: '', summary: '', ops: [op({ w: 2, d: 2 }), op({ y: 5, w: 2, d: 2, label: 'cloud' })] });
    expect(b.floating.cells).toBe(4);
    expect(b.floating.near[0]).toMatch(/cloud/);
  });
  it('paint recolours existing cells and never creates new ones', () => {
    const b = buildScript({ title: '', summary: '', ops: [op({ w: 2, d: 1 }), op({ op: 'paint', x: 0, w: 5, h: 5, d: 5, color: 'Blue' })] });
    expect(b.grid.size).toBe(2);
    expect([...b.grid.cells.values()].every((c) => c.color === 1)).toBe(true);
  });
  it('hollow roofs keep a connected shell with fewer cells', () => {
    const solid = buildScript({ title: '', summary: '', ops: [op({ op: 'roof', w: 10, d: 10, style: 'gable_x' })] });
    const hollow = buildScript({ title: '', summary: '', ops: [op({ op: 'roof', w: 10, d: 10, style: 'gable_x', hollow: true })] });
    expect(hollow.grid.size).toBeLessThan(solid.grid.size);
    expect(hollow.floating.cells).toBe(0);
  });
  it('a hollow room gets a two-layer ceiling so it interlocks', () => {
    const r = generateDesign(design([op({ w: 12, h: 8, d: 10, hollow: true, color: 'White' })]), emptyInventory(), cfg);
    expect(r.validation.componentCount).toBe(1);
    expect(r.validation.floatingCount).toBe(0);
  });
});

describe('designer contract', () => {
  it('schema is strict: every object lists all its properties as required', () => {
    const check = (s: Record<string, unknown>) => {
      if (s.type === 'object') {
        expect(s.additionalProperties).toBe(false);
        expect([...(s.required as string[])].sort()).toEqual(Object.keys(s.properties as object).sort());
        for (const v of Object.values(s.properties as Record<string, Record<string, unknown>>)) check(v);
      }
      if (s.type === 'array') check(s.items as Record<string, unknown>);
    };
    check(DESIGN_SCHEMA as unknown as Record<string, unknown>);
  });
  it('turns a model answer into a design, and a question into a reply', () => {
    const got = responseToIntent({ reply: '', title: 'Hut', summary: 's', mode: 'hybrid', budget: 40, budgetScope: 'additional', targetPieces: 300, partSize: 'small', smoothTops: false, ops: [op({ w: 3 })] }, null);
    expect(got.intent!.mode).toBe('hybrid');
    expect(got.intent!.budget).toBe(40);
    expect(got.intent!.budgetScope).toBe('additional');
    expect(got.intent!.targetPieces).toBe(300);
    const q = responseToIntent({ reply: 'What colour?', ops: [] }, null);
    expect(q.intent).toBeNull();
    expect(q.reply).toBe('What colour?');
    expect(responseToIntent('garbage', null).intent).toBeNull();
  });
  it('message carries the current design, inventory summary and engine feedback', () => {
    const inv = effectiveStock(invWith('SAMPLE-STARTER'));
    const m = buildDesignerMessage('make it taller', tudor(), inv, 'Op 3 floats');
    expect(m).toMatch(/make it taller/);
    expect(m).toMatch(/jettied upper storey/);
    expect(m).toMatch(/The customer owns \d+ pieces/);
    expect(m).toMatch(/Op 3 floats/);
  });
  it('critique flags a piece count far from the request, and stays quiet when close', () => {
    const r = generateDesign(tudor({ targetPieces: 2000 }), emptyInventory(), cfg);
    expect(critique(r).join(' ')).toMatch(/asked for about 2000 pieces/);
    const ok = generateDesign(tudor({ targetPieces: r.placements.length }), emptyInventory(), cfg);
    expect(critique(ok)).toEqual([]);
  });
});

describe('inventory modes', () => {
  it('only-my-bricks never exceeds inventory; when it cannot fit, it says so and shows what is missing', () => {
    const inv = invWith('SAMPLE-STARTER');
    const stock = effectiveStock(inv);
    const before = JSON.stringify([...stock]);
    const small = generateDesign(design([op({ w: 4, h: 2, d: 2 })], { mode: 'owned' }), inv, cfg);
    expect(small.status).not.toBe('infeasible');
    expect(small.placements.every((p) => p.source === 'owned')).toBe(true);
    expect(small.quotes.missing.pieces).toBe(0);
    const used = new Map<string, number>();
    for (const p of small.placements) used.set(`${p.part}|${p.color}`, (used.get(`${p.part}|${p.color}`) ?? 0) + 1);
    for (const [k, n] of used) expect(n).toBeLessThanOrEqual(stock.get(k) ?? 0);
    const big = generateDesign(tudor({ mode: 'owned' }), invWith('SAMPLE-TINY'), cfg);
    expect(big.status).toBe('infeasible');
    expect(big.intent.mode).toBe('hybrid');
    expect(big.alternatives.length).toBeGreaterThan(0);
    expect(JSON.stringify([...effectiveStock(inv)])).toBe(before); // previews never consume inventory
  });
  it('hybrid counts owned vs missing exactly (5 needed, 3 owned → 2 missing)', () => {
    const placements: Placement[] = Array.from({ length: 5 }, (_, i) => ({ uid: `p${i}`, part: '3001', color: 4, x: i * 4, y: 0, z: 0, w: 4, d: 2, rot: 0, feature: 't', step: 1, source: i < 3 ? 'owned' : 'purchase' }));
    const bom = buildBom(placements, cfg);
    expect(bom[0].qty).toBe(5); expect(bom[0].owned).toBe(3); expect(bom[0].missing).toBe(2);
    expect(quote('missing', bom, placements, cfg).partsCost).toBeCloseTo(2 * bom[0].unitPrice, 1);
    const g = new VoxelGrid();
    for (let x = 0; x < 20; x++) for (let z = 0; z < 2; z++) g.set(x, 0, z, 4, 'wall');
    const stock = new Map([['3001|4', 3]]);
    const r = decompose(g, { mode: 'hybrid', stock, allowColorSubstitution: false, variant: 0 });
    expect(r.placements.filter((p) => p.source === 'owned').length).toBe(3);
    expect(stock.get('3001|4')).toBe(3); // caller's inventory not consumed
  });
  it('smooth tops add tiles; owned mode uses only tiles the customer owns', () => {
    const plain = generateDesign(design([op({ w: 6, h: 3, d: 4 })]), emptyInventory(), cfg);
    const tiled = generateDesign(design([op({ w: 6, h: 3, d: 4 })], { smoothTops: true }), emptyInventory(), cfg);
    expect(tiled.placements.filter((p) => PART_BY_ID[p.part].kind === 'tile').length).toBeGreaterThan(0);
    expect(tiled.placements.length).toBeGreaterThan(plain.placements.length);
    const owned = generateDesign(design([op({ w: 4, h: 2, d: 2 })], { smoothTops: true, mode: 'owned' }), invWith('SAMPLE-STARTER'), cfg);
    expect(owned.placements.every((p) => p.source === 'owned')).toBe(true);
  });
});

describe('budgets', () => {
  it('an impossible budget is reported honestly, with the cost breakdown', () => {
    const r = generateDesign(tudor({ budget: 5 }), emptyInventory(), cfg);
    expect(r.status).toBe('infeasible');
    expect(r.messages.join(' ')).toMatch(/over your \$5 budget/);
    expect(r.alternatives.some((a) => /Digital/.test(a.label))).toBe(true);
    expect(critique(r).join(' ')).toMatch(/over the \$5 budget/);
  });
});

describe('validation catches defects', () => {
  it('detects overlaps, floating bricks, duplicate ids and over-allocation', () => {
    const base: Placement = { uid: 'a', part: '3001', color: 4, x: 0, y: 0, z: 0, w: 4, d: 2, rot: 0, feature: 't', step: 1, source: 'owned' };
    const v = validate([base, { ...base, uid: 'a' }, { ...base, uid: 'c', x: 10, y: 3 }], new Map([['3001|4', 1]]));
    const codes = v.issues.map((i) => i.code);
    expect(codes).toContain('duplicate-id');
    expect(codes).toContain('overlap');
    expect(codes).toContain('floating');
    expect(codes).toContain('over-allocation');
  });
  it('detects wrong dimensions', () => {
    const v = validate([{ uid: 'a', part: '3001', color: 4, x: 0, y: 0, z: 0, w: 3, d: 2, rot: 0, feature: 't', step: 1, source: 'purchase' }], null);
    expect(v.issues.map((i) => i.code)).toContain('invalid-dimensions');
  });
  it('connection graph sees the example as one piece', () => {
    const r = generateDesign(tudor(), emptyInventory(), cfg);
    expect(components(connectionGraph(r.placements)).length).toBe(1);
  });
});

describe('inventory import', () => {
  it('multiplies duplicate set copies and applies adjustments', () => {
    const inv: Inventory = { sets: [{ ...SAMPLE_SET_BY_NUM['SAMPLE-TINY'], copies: 3 }], loose: [{ part: '3001', color: 4, qty: 1 }], adjustments: [{ part: '3001', color: 4, qty: -2 }] };
    const s = effectiveStock(inv);
    expect(s.get('3001|4')).toBe(2 * 3 + 1 - 2);
    expect(s.get('3003|4')).toBe(9);
  });
  it('imports Rebrickable-style CSV and BrickLink XML, rejecting bad rows', () => {
    const r = importCsv('Part,Color,Quantity\n3001,4,10\n3001,4,2\n3003,Blue,5\nbad,row\n3004,15,-1');
    expect(r.lines.find((l) => l.part === '3001')!.qty).toBe(12);
    expect(r.lines.find((l) => l.part === '3003')!.color).toBe(1);
    expect(r.skipped.length).toBe(2);
    const back = importBrickLinkXml(exportBrickLinkXml([{ part: '3001', color: 4, qty: 7 }]));
    expect(back.lines).toEqual([{ part: '3001', color: 4, qty: 7 }]);
  });
});

describe('pricing', () => {
  it('price yields the target contribution margin and handles impossible margins', () => {
    const r = generateDesign(tudor(), emptyInventory(), cfg);
    const q = r.quotes.kit;
    expect(q.contributionMargin).toBeGreaterThanOrEqual(cfg.targetMargin - 0.01);
    expect(q.paymentFees).toBeCloseTo(q.price * cfg.paymentPct + cfg.paymentFixed, 2);
    const bad = quote('kit', r.bom, r.placements, { ...cfg, targetMargin: 0.99 });
    expect(bad.feasibleMargin).toBe(false);
    expect(Number.isNaN(bad.price)).toBe(true);
  });
  it('missing-parts quote never charges for owned parts', () => {
    const r = generateDesign(tudor({ mode: 'hybrid' }), invWith('SAMPLE-STARTER'), cfg);
    const ownedCost = r.bom.reduce((a, l) => a + l.owned * l.unitPrice, 0);
    const missingCost = r.bom.reduce((a, l) => a + l.missing * l.unitPrice, 0);
    expect(ownedCost).toBeGreaterThan(0);
    expect(r.quotes.missing.partsCost).toBeCloseTo(missingCost, 1);
    expect(r.quotes.kit.partsCost).toBeCloseTo(ownedCost + missingCost, 1);
    expect(r.ownedValue).toBeCloseTo(ownedCost, 1);
  });
});

describe('determinism', () => {
  it('same script gives the same model', () => {
    const a = generateDesign(tudor(), emptyInventory(), cfg), b = generateDesign(tudor(), emptyInventory(), cfg);
    expect(a.placements.map((p) => `${p.part}${p.x}${p.y}${p.z}`)).toEqual(b.placements.map((p) => `${p.part}${p.x}${p.y}${p.z}`));
  });
});
