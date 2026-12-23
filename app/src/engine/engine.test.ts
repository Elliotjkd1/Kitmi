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
import { DESIGN_SCHEMA, buildDesignerMessage, buildDesignerPrompt, critique, preferRevision, responseToIntent } from './designer';
import type { BuildOp, DesignIntent, Inventory, Placement } from './types';

const cfg = DEFAULT_PRICING;
const invWith = (...setNums: string[]): Inventory => ({ sets: setNums.map((n) => ({ ...SAMPLE_SET_BY_NUM[n], copies: 1 })), loose: [], adjustments: [] });
const op = (o: Partial<BuildOp>): BuildOp => ({ op: 'box', x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, x2: 0, z2: 0, r: 0, color: 'Red', color2: '', part: '', style: '', hollow: false, label: 'part', ...o });
const design = (ops: BuildOp[], extra: Partial<DesignIntent> = {}): DesignIntent => ({ title: 'Test', script: { title: 'Test', summary: '', ops }, mode: 'market', allowColorSubstitution: true, partSize: 'small', notes: [], ...extra });
const tudor = (extra: Partial<DesignIntent> = {}) => ({ ...tudorExample(), ...extra });

/** Shared consistency checks for any result: parts list, steps and model all agree. */
function assertConsistent(r: ReturnType<typeof generateDesign>) {
  const bomTotal = r.bom.reduce((a, l) => a + l.qty, 0);
  expect(bomTotal).toBe(r.pieces);
  for (const l of r.bom) {
    expect(l.owned + l.missing).toBe(l.qty);
    if (PART_BY_ID[l.part].look !== 'extra' && PART_BY_ID[l.part].kind !== 'detail') expect(r.placements.filter((p) => p.part === l.part && p.color === l.color).length).toBe(l.qty);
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
  it('the parts and the rest in the over-budget message add up to its total', () => {
    for (const extra of [{}, { mode: 'hybrid' as const }, { budgetScope: 'additional' as const }]) {
      const r = generateDesign(design([op({ w: 10, h: 6, d: 8 })], { budget: 5, ...extra }), invWith(Object.keys(SAMPLE_SET_BY_NUM)[0]), cfg);
      const m = /comes to \$([\d.]+), .*Parts are \$([\d.]+) .*other \$([\d.]+)/.exec(r.messages.join(' '));
      expect(m).not.toBeNull();
      expect(Number(m![2]) + Number(m![3])).toBeCloseTo(Number(m![1]), 2);
      expect(Number(m![2])).toBe((Object.keys(extra).length ? r.quotes.missing : r.quotes.kit).partsCost);
    }
  });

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

describe('real special parts and finishes', () => {
  const r = generateDesign(tudor(), emptyInventory(), cfg);
  it('the example uses real windows, a real door, flowers and a fence, and stays one connected build', () => {
    const ids = new Set(r.placements.map((p) => p.part));
    for (const id of ['60596', '60592', '60594', '24866', '33303']) expect(ids.has(id)).toBe(true);
    expect(r.validation.connected).toBe(true);
  });
  it('the parts list includes the elements that complete special parts (glass, door, lattice)', () => {
    const qty = (id: string) => r.bom.filter((l) => l.part === id).reduce((a, l) => a + l.qty, 0);
    expect(qty('60601')).toBe(qty('60592')); // one glass per small window
    expect(qty('60623')).toBe(qty('60596')); // one door per frame
    expect(qty('60607')).toBe(2 * qty('60594')); // two lattice panes per large window
    expect(r.pieces).toBeGreaterThan(r.placements.length);
    expect(r.bom.find((l) => l.part === '60601')!.color).toBe(47); // glass is clear
  });
  it('a door is never overlapped by bricks and the wall above rests on its top', () => {
    const door = r.placements.find((p) => p.part === '60596')!;
    const g = connectionGraph(r.placements);
    expect([...g.adj.get(door.uid)!.keys()].some((u) => g.byUid.get(u)!.y === door.y + 6)).toBe(true);
    expect(r.validation.issues.some((i) => i.code === 'overlap')).toBe(false);
  });
  it('masonry texture uses real masonry bricks; a two-colour roof mixes whole bricks without loosening anything', () => {
    expect(r.placements.some((p) => p.part === '98283')).toBe(true);
    const roof = r.placements.filter((p) => p.feature === 'shingled gable roof');
    expect(new Set(roof.map((p) => p.color))).toEqual(new Set([320, 4]));
  });
  it('an unknown part name is reported, not guessed', () => {
    const b = buildScript({ title: 't', summary: '', ops: [op({ op: 'part', part: 'jetpack' })] });
    expect(b.issues[0].message).toMatch(/unknown part "jetpack"/);
  });
  it('a special part comes in a colour it is really made in', () => {
    const d = generateDesign(design([op({ op: 'box', w: 6, h: 4, d: 1, color: 'White' }), op({ op: 'part', part: 'window_large', x: 1, color: 'Sand Green' })]), emptyInventory(), cfg);
    const w = d.placements.find((p) => p.part === '60594')!;
    expect(w.color).not.toBe(378);
  });
  it('BrickLink export uses BrickLink numbers where they differ', () => {
    expect(exportBrickLinkXml([{ part: '6141', color: 4, qty: 3 }])).toMatch(/<ITEMID>4073</);
  });
});

describe('design first', () => {
  it('the prompt puts design quality before size and lists the real special parts', () => {
    const p = buildDesignerPrompt();
    expect(p).toMatch(/DESIGN QUALITY COMES BEFORE SIZE/);
    expect(p).toMatch(/window_large/);
    expect(p).not.toMatch(/aim for 250-600 pieces/);
    expect(DESIGN_SCHEMA.required).toContain('plan');
  });
  it('no "make it bigger" push when the customer gave no piece count', () => {
    const small = generateDesign(design([op({ w: 3, h: 3, d: 3 })]), emptyInventory(), cfg);
    expect(critique(small).join(' ')).not.toMatch(/too small|larger/i);
  });
  it('a revision with the same problems is not taken unless it adds detail', () => {
    const a = generateDesign(tudor(), emptyInventory(), cfg);
    expect(preferRevision(a, a)).toBe(false);
  });
  it('the plan is kept with the script for later edits', () => {
    const out = responseToIntent({ title: 'T', plan: { definingFeatures: ['bay'], scale: 's', silhouette: 'x', palette: [], focalPoint: 'f', passes: [] }, ops: [op({})] }, null);
    expect(out.intent!.script.plan!.definingFeatures).toEqual(['bay']);
    expect(buildDesignerMessage('edit', out.intent, null)).toMatch(/"definingFeatures":\["bay"\]/);
  });
});

describe('review round 1 fixes', () => {
  it('a wheel pair is real parts: holder, 2 wheels, 2 tyres, and the chassis connects to its middle studs only', () => {
    const d = generateDesign(design([op({ op: 'part', part: 'wheel_pair', x: 0, y: 0, z: 0, color: 'Light Bluish Gray' }), op({ op: 'box', x: 1, y: 1, z: 0, w: 2, h: 2, d: 2, color: 'Red' })]), emptyInventory(), cfg);
    const qty = (id: string) => d.bom.filter((l) => l.part === id).reduce((a, l) => a + l.qty, 0);
    expect([qty('4870'), qty('34337'), qty('59895')]).toEqual([1, 2, 2]);
    expect(d.bom.find((l) => l.part === '59895')!.color).toBe(0);
    expect(d.validation.connected).toBe(true);
  });
  it('a must-see feature hidden behind a wall is reported; a visible one is not', () => {
    const plan = { definingFeatures: [], mustSee: ['fox'], scale: '', silhouette: '', palette: [], focalPoint: '', passes: [] };
    const hidden = { ...design([op({ op: 'box', w: 6, h: 3, d: 6, color: 'White', label: 'van body' }), op({ op: 'box', x: 2, y: 3, z: 2, w: 2, h: 1, d: 2, color: 'Orange', label: 'fox head' }), op({ op: 'box', x: 0, y: 3, z: 4, w: 6, h: 2, d: 2, color: 'White', label: 'front wall' }), op({ op: 'box', x: 4, y: 3, z: 0, w: 2, h: 2, d: 4, color: 'White', label: 'side wall' }), op({ op: 'box', x: 0, y: 5, z: 0, w: 6, h: 1, d: 6, color: 'White', label: 'roof slab' })]) };
    hidden.script.plan = plan;
    expect(critique(generateDesign(hidden, emptyInventory(), cfg)).join(' ')).toMatch(/fox head \(\d+% visible[^)]*\) cannot be seen/);
    const shown = { ...design([op({ op: 'box', w: 6, h: 3, d: 6, color: 'White', label: 'van body' }), op({ op: 'box', x: 2, y: 3, z: 2, w: 2, h: 1, d: 2, color: 'Orange', label: 'fox head' })]) };
    shown.script.plan = plan;
    expect(critique(generateDesign(shown, emptyInventory(), cfg)).join(' ')).not.toMatch(/cannot be seen|must-see/);
  });
  it('the result reports the piece target honestly', () => {
    const r = generateDesign(tudor({ targetPieces: 300 }), emptyInventory(), cfg);
    expect(r.messages.join(' ')).toMatch(/Piece target 300.*built \d+ \(\+\d+%\)/);
  });
});

describe('review round 2 fixes', () => {
  const plan = (mustSee: string[]) => ({ definingFeatures: [], mustSee, scale: '', silhouette: '', palette: [], focalPoint: '', passes: [] });
  it('"two fish" needs two separately labelled fish, each visible', () => {
    const one = design([op({ op: 'box', w: 6, h: 1, d: 6, color: 'White', label: 'floor' }), op({ op: 'box', x: 1, y: 1, z: 4, w: 2, h: 1, d: 1, color: 'Orange', label: 'fish' })]);
    one.script.plan = plan(['two orange fish']);
    expect(critique(generateDesign(one, emptyInventory(), cfg)).join(' ')).toMatch(/asks for 2, but only 1/);
    const two = design([op({ op: 'box', w: 6, h: 1, d: 6, color: 'White', label: 'floor' }), op({ op: 'box', x: 1, y: 1, z: 4, w: 2, h: 1, d: 1, color: 'Orange', label: 'fish 1' }), op({ op: 'box', x: 4, y: 1, z: 4, w: 2, h: 1, d: 1, color: 'Orange', label: 'fish 2' })]);
    two.script.plan = plan(['two orange fish']);
    expect(critique(generateDesign(two, emptyInventory(), cfg)).join(' ')).not.toMatch(/asks for|cannot be seen/);
  });
  it('"camera 1 lens" is an ID, not a count, and "wheel pair" is not two of anything', () => {
    const d = design([op({ op: 'box', w: 6, h: 1, d: 6, color: 'White', label: 'floor' }), op({ op: 'box', x: 1, y: 1, z: 5, w: 1, h: 1, d: 1, color: 'Black', label: 'camera 1 lens' }),
      op({ op: 'box', x: 3, y: 1, z: 2, w: 1, h: 1, d: 1, color: 'Black', label: 'camera 2 lens' }), op({ op: 'box', x: 2, y: 1, z: 3, w: 4, h: 3, d: 3, color: 'White', label: 'shop wall' })]);
    d.script.plan = plan(['camera 1 lens', 'camera 2 lens', 'front wheel pair']);
    const t = critique(generateDesign(d, emptyInventory(), cfg)).join(' ');
    expect(t).not.toMatch(/"camera 1 lens":/);
    expect(t).toMatch(/"camera 2 lens": camera 2 lens \(/);
    expect(t).not.toMatch(/asks for 2/);
  });
  it('window glass lets a fish be seen (the frame blocks part); a brick wall hides it', () => {
    const build = (front: BuildOp) => {
      const d = design([op({ op: 'box', w: 6, h: 1, d: 6, color: 'White', label: 'floor' }), op({ op: 'box', x: 2, y: 1, z: 4, w: 2, h: 1, d: 1, color: 'Orange', label: 'fish' }),
        op({ op: 'box', x: 0, y: 1, z: 5, w: 6, h: 4, d: 1, color: 'Medium Azure', label: 'front wall' }), op({ op: 'box', x: 5, y: 1, z: 0, w: 1, h: 4, d: 5, color: 'Medium Azure', label: 'side wall' }),
        op({ op: 'box', x: 0, y: 5, z: 0, w: 6, h: 1, d: 6, color: 'Medium Azure', label: 'roof' }), front]);
      d.script.plan = plan(['fish']);
      return critique(generateDesign(d, emptyInventory(), cfg)).join(' ');
    };
    const pct = (t: string) => Number(/fish \((\d+)% visible\)/.exec(t)?.[1] ?? 100);
    const glass = build(op({ op: 'part', part: 'window_small', x: 2, y: 1, z: 5, color: 'White', style: 'S', label: 'shop window' }));
    const wall = build(op({ op: 'paint', x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, color: 'White', label: 'nothing' }));
    expect(wall).toMatch(/fish \(0% visible, blocked by "front wall"/);
    expect(pct(glass)).toBeGreaterThan(10); // seen through the glass, partly blocked by the frame
  });
  it('a tile_1x2 is a real smooth 1x2 tile that attaches on top', () => {
    const d = generateDesign(design([op({ op: 'box', w: 4, h: 2, d: 2, color: 'Tan', label: 'head' }), op({ op: 'part', part: 'tile_1x2', x: 1, y: 2, z: 1, color: 'Black', style: 'S', label: 'eyelid' })]), emptyInventory(), cfg);
    const t = d.placements.find((p) => p.feature === 'eyelid');
    expect([t?.part, t?.w, t?.d]).toEqual(['3069b', 2, 1]);
    expect(d.validation.connected).toBe(true);
  });
  it('a revision that shows the must-see feature better wins', () => {
    const plan = { definingFeatures: [], mustSee: ['fish'], scale: '', silhouette: '', palette: [], focalPoint: '', passes: [] };
    const mk = (fishZ: number) => { const d = design([op({ op: 'box', w: 6, h: 1, d: 6, color: 'White', label: 'floor' }), op({ op: 'box', x: 2, y: 1, z: fishZ, w: 2, h: 1, d: 1, color: 'Orange', label: 'fish' }), op({ op: 'box', x: 0, y: 1, z: 3, w: 6, h: 2, d: 1, color: 'White', label: 'low wall' })]); d.script.plan = plan; return generateDesign(d, emptyInventory(), cfg); };
    expect(preferRevision(mk(1), mk(5))).toBe(true);
    expect(preferRevision(mk(5), mk(1))).toBe(false);
  });
  it('a side eye is a side-stud brick plus a round tile in the second colour', () => {
    const d = generateDesign(design([op({ op: 'box', w: 3, h: 2, d: 3, color: 'White', label: 'head' }), op({ op: 'part', part: 'side_eye', x: 1, y: 1, z: 2, color: 'White', color2: 'Black', style: 'S', label: 'eye' })]), emptyInventory(), cfg);
    const line = (id: string) => d.bom.find((l) => l.part === id);
    expect(line('87087')?.qty).toBe(1);
    expect(line('98138')?.color).toBe(0);
    expect(d.validation.connected).toBe(true);
  });
  it('slope parts are real 45° slopes facing the requested way', () => {
    const d = generateDesign(design([op({ op: 'box', w: 4, h: 2, d: 4, color: 'Orange', label: 'head' }), op({ op: 'part', part: 'slope_1x2', x: 0, y: 2, z: 1, color: 'Orange', style: 'S', label: 'left ear' }), op({ op: 'part', part: 'slope_2x2', x: 2, y: 2, z: 1, color: 'Orange', style: 'E', label: 'right ear' })]), emptyInventory(), cfg);
    const ears = d.placements.filter((p) => p.feature.includes('ear'));
    expect(ears.map((p) => [p.part, p.facing]).sort()).toEqual([['3039', 'E'], ['3040', 'S']]);
    expect(d.validation.connected).toBe(true);
  });
});

describe('AI provider config', () => {
  it('only allows a free Ollama fallback, never a billed one', async () => {
    const { readAiConfig, providerLabelWithFallback } = await import('../../server/providers');
    const a = readAiConfig({ KW_AI_PROVIDER: 'codex', KW_AI_FALLBACK: 'ollama' });
    expect(a.fallback?.provider).toBe('ollama');
    expect(a.fallback?.fallback).toBeUndefined();
    expect(a.fallback?.ollamaNumCtx).toBeGreaterThanOrEqual(16384);
    expect(providerLabelWithFallback(a)).toContain('falls back to open-source model qwen3:8b');
    expect(readAiConfig({ KW_AI_PROVIDER: 'codex', KW_AI_FALLBACK: 'anthropic' }).fallback).toBeUndefined();
    expect(readAiConfig({ KW_AI_PROVIDER: 'ollama', KW_AI_FALLBACK: 'ollama' }).fallback).toBeUndefined();
  });
});

describe('review round 5 fixes', () => {
  const box = (label: string, x: number, color = 'Red') => ({ op: 'box', x, y: 1, z: 0, w: 1, h: 1, d: 1, color, label }) as BuildOp;
  const run = (ops: BuildOp[], mustSee: string[], maxPieces?: number) => {
    const intent = { kind: 'script', script: { ops: [{ op: 'base', w: 12, d: 3, color: 'Tan', label: 'shared sill for two pairs of spectacles' } as BuildOp, ...ops], plan: { definingFeatures: [], mustSee } }, maxPieces } as unknown as DesignIntent;
    return generateDesign(intent, emptyInventory(), DEFAULT_PRICING);
  };
  it('groups "pair 1"/"pair 2" ops into two instances and ignores "sill for two pairs"', () => {
    const r = run([box('pairs 1 left rim', 1), box('pairs 1 right rim', 3), box('pairs 2 blue square left spectacle lens', 6, 'Blue'), box('pairs 2 bridge', 8, 'Blue')], ['two pairs of spectacles']);
    expect(critique(r).join(' ')).not.toMatch(/asks for 2/);
    const one = run([box('pairs 1 left rim', 1), box('pairs 1 right rim', 3)], ['two pairs of spectacles']);
    expect(critique(one).join(' ')).toMatch(/asks for 2, but only 1/);
  });
  it('an over-cap result is infeasible, names the excess and the largest groups', () => {
    const r = run([{ op: 'box', x: 0, y: 0, z: 0, w: 8, h: 3, d: 2, color: 'White', label: 'shop front' } as BuildOp], [], 2);
    expect(r.status).toBe('infeasible');
    expect(r.alternatives.some((a) => /Trim to 2 pieces/.test(a.label))).toBe(true);
    expect(critique(r).join(' ')).toMatch(/remove at least \d+\. Largest piece groups: "/);
  });
});

describe('ground budget', () => {
  it('flags stacked lawn layers that eat the piece count', () => {
    const lawn = (y: number) => ({ op: 'box', x: 0, y, z: 0, w: 16, h: 1, d: 16, color: 'Green', label: `lawn layer ${y}` }) as BuildOp;
    const intent = { kind: 'script', script: { ops: [{ op: 'base', w: 0, d: 0, color: 'Green', label: 'base' } as BuildOp, lawn(0), lawn(1), lawn(2), { op: 'box', x: 5, y: 3, z: 5, w: 4, h: 3, d: 4, color: 'White', label: 'cottage', hollow: true } as BuildOp], plan: { definingFeatures: [], mustSee: [] } } } as unknown as DesignIntent;
    const r = generateDesign(intent, emptyInventory(), DEFAULT_PRICING);
    expect(critique(r).join(' ')).toMatch(/are ground, stacked in \d+ layer/);
  });
});

describe('review round 6 fixes', () => {
  it('a vessel cylinder keeps an empty mouth; a tower stays closed', () => {
    const run = (style?: string, hollow?: boolean) => buildScript({ ops: [{ op: 'cylinder', x: 6, y: 0, z: 6, r: 2.5, h: 4, color: 'Blue', label: 'bucket', style, hollow } as BuildOp] } as never);
    // cells on the top layer: a ring for the vessel, a full disc for the closed tower
    const top = (b: ReturnType<typeof buildScript>) => { const ys = [...b.grid.cells.keys()].map((k) => Number(k.split(',')[1])); const t = Math.max(...ys); return ys.filter((y) => y === t).length; };
    const floor = (b: ReturnType<typeof buildScript>) => { const ys = [...b.grid.cells.keys()].map((k) => Number(k.split(',')[1])); const f = Math.min(...ys); return ys.filter((y) => y === f).length; };
    expect(top(run('vessel'))).toBeLessThan(top(run(undefined, true)));
    expect(floor(run('vessel'))).toBe(floor(run(undefined, true)));
    expect(floor(run('ring'))).toBe(top(run('vessel')));
  });
});

describe('ground bridging', () => {
  it('re-tiles the bottom plate layer so strips standing side by side become one build', async () => {
    const { bridgeGroundLayer } = await import('./generate');
    const P = (uid: string, part: string, x: number, y: number, z: number, w: number, d: number) => ({ uid, part, color: 0, x, y, z, w, d, rot: 0, feature: 'base', step: 1, source: 'purchase' }) as unknown as Placement;
    // two 1-wide rows of plates on two layers, never crossing: two assemblies
    const ps = [P('a', '3460', 0, 0, 0, 8, 1), P('b', '3460', 0, 0, 1, 8, 1), P('c', '3460', 0, 1, 0, 8, 1), P('d', '3460', 0, 1, 1, 8, 1)];
    expect(components(connectionGraph(ps)).length).toBe(2);
    const out = bridgeGroundLayer(ps);
    expect(components(connectionGraph(out)).length).toBe(1);
    expect(out.filter((p) => p.y === 0).reduce((a, p) => a + p.w * p.d, 0)).toBe(16);
  });
});

describe('review round 7 fixes', () => {
  const P = (uid: string, part: string, color: number, x: number, y: number, z: number, w: number, d: number, source = 'purchase') => ({ uid, part, color, x, y, z, w, d, rot: 0, feature: uid, step: 1, source }) as unknown as Placement;
  it('re-tiles a bottom brick course to join assemblies and tie on a bare sill strip, without adding pieces', async () => {
    const { bridgeGroundLayer } = await import('./generate');
    // stone sill: three 1x4 rows; glass on row 0, a bun on row 1, nothing on row 2
    const ps = [P('s0', '3010', 71, 0, 0, 0, 4, 1), P('s1', '3010', 71, 0, 0, 1, 4, 1), P('s2', '3010', 71, 0, 0, 2, 4, 1), P('glass', '3010', 47, 0, 1, 0, 4, 1), P('bun', '3010', 19, 0, 1, 1, 4, 1)];
    expect(components(connectionGraph(ps)).length).toBe(3);
    const out = bridgeGroundLayer(ps, 4, 0);
    expect(components(connectionGraph(out)).length).toBe(1);
    expect(out.length).toBeLessThanOrEqual(ps.length);
    expect(out.filter((p) => p.y === 0).every((p) => Math.max(p.w, p.d) <= 4)).toBe(true);
  });
  it('never re-cuts owned pieces', async () => {
    const { bridgeGroundLayer } = await import('./generate');
    const ps = [P('s0', '3010', 71, 0, 0, 0, 4, 1, 'owned'), P('s1', '3010', 71, 0, 0, 1, 4, 1, 'owned'), P('a', '3010', 47, 0, 1, 0, 4, 1), P('b', '3010', 19, 0, 1, 1, 4, 1)];
    expect(bridgeGroundLayer(ps)).toBe(ps);
  });
  it('asks for a stability fix with its cause when the estimate is poor', () => {
    const intent = responseToIntent({ title: 'Tipsy', summary: '', ops: [
      { op: 'box', x: 0, y: 0, z: 0, w: 2, h: 1, d: 2, color: 'Red', label: 'foot' },
      { op: 'box', x: 0, y: 1, z: 0, w: 12, h: 1, d: 2, color: 'Red', label: 'long arm' },
    ] } as never, null).intent!;
    const r = generateDesign(intent, emptyInventory(), DEFAULT_PRICING);
    expect(r.validation.stabilityEstimate).toBe('poor');
    expect(critique(r).some((t) => t.startsWith('Estimated stability is poor.'))).toBe(true);
  });
});

describe('review round 8 fixes', () => {
  it('re-cuts plain courses into fewer parts to meet a hard cap, staying one build', async () => {
    const { repackToCap } = await import('./generate');
    const P = (uid: string, part: string, x: number, y: number, z: number, w: number, d: number) => ({ uid, part, color: 71, x, y, z, w, d, rot: 0, feature: 'wall', step: 1, source: 'purchase' }) as unknown as Placement;
    // a 4x2 course cut into four 1x2 bricks, on a 4x2 plate
    const ps = [P('b', '3020', 0, 0, 0, 4, 2), P('a1', '3004', 0, 1, 0, 2, 1), P('a2', '3004', 2, 1, 0, 2, 1), P('a3', '3004', 0, 1, 1, 2, 1), P('a4', '3004', 2, 1, 1, 2, 1)];
    const out = repackToCap(ps, (q) => q.length, 3, 4);
    expect(out.length).toBeLessThanOrEqual(3);
    expect(components(connectionGraph(out)).length).toBe(1);
    expect(repackToCap(ps, (q) => q.length, 5, 4)).toBe(ps); // already within the cap
  });
  it('the plan view is part of the schema and steers the visibility message', async () => {
    const { VIEW_DIRS } = await import('./view');
    expect(Object.keys(VIEW_DIRS)).toEqual(['three-quarter', 'front', 'side', 'top']);
    const plan = (DESIGN_SCHEMA as unknown as { properties: { plan: { required: string[] } } }).properties.plan;
    expect(plan.required).toContain('view');
    const intent = responseToIntent({ title: 'Shop', summary: '', plan: { definingFeatures: [], mustSee: ['lamp'], view: 'front', scale: '', silhouette: '', palette: [], focalPoint: '', passes: [] }, ops: [
      { op: 'box', x: 0, y: 0, z: 0, w: 4, h: 3, d: 4, color: 'Red', label: 'shop wall' },
      { op: 'box', x: 1, y: 0, z: -2, w: 2, h: 1, d: 1, color: 'Yellow', label: 'lamp behind' },
    ] } as never, null).intent!;
    expect(intent.script.plan?.view).toBe('front');
    const r = generateDesign(intent, emptyInventory(), DEFAULT_PRICING);
    expect(critique(r).join(' ')).toContain('front (south), near eye level');
  });
});
