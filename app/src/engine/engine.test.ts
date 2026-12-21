import { describe, expect, it } from 'vitest';
import { interpret, parseNew } from './parser';
import { autoOwned, generateDesign } from './generate';
import { DEFAULT_PRICING, buildBom, quote } from './pricing';
import { effectiveStock, emptyInventory, exportBrickLinkXml, importBrickLinkXml, importCsv, SAMPLE_SET_BY_NUM } from './inventory';
import { decompose } from './decompose';
import { validate } from './validate';
import { verifySteps } from './instructions';
import { VoxelGrid } from './voxel';
import { PART_BY_ID } from './catalog';
import { RECIPES, buildSubject } from './templates';
import type { DesignIntent, Inventory, Placement } from './types';

const cfg = DEFAULT_PRICING;
const gen = (text: string, inv: Inventory = emptyInventory()) => {
  const o = parseNew(text);
  if (!o.intent) throw new Error(o.clarification);
  return generateDesign(o.intent, inv, cfg);
};
const invWith = (...setNums: string[]): Inventory => ({ sets: setNums.map((n) => ({ ...SAMPLE_SET_BY_NUM[n], copies: 1 })), loose: [], adjustments: [] });

/** Shared consistency checks (Scenario G) for any result. */
function assertConsistent(placements: Placement[], r: ReturnType<typeof gen>) {
  const bomTotal = r.bom.reduce((a, l) => a + l.qty, 0);
  expect(bomTotal).toBe(placements.length);
  for (const l of r.bom) {
    expect(l.owned + l.missing).toBe(l.qty);
    expect(placements.filter((p) => p.part === l.part && p.color === l.color).length).toBe(l.qty);
  }
  expect(verifySteps(placements, r.steps).ok).toBe(true);
  expect(r.validation.geometryVerified).toBe(true);
  expect(new Set(placements.map((p) => p.uid)).size).toBe(placements.length);
}

describe('parser', () => {
  it('parses Scenario A castle request', () => {
    const o = parseNew('Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75.');
    const s = o.intent!.subjects[0];
    expect(s.type).toBe('castle');
    expect(s.params.towers).toBe(2);
    expect(s.colors.roof).toBe(1);
    expect(s.features.drawbridge).toBe(true);
    expect(s.scale).toBeLessThan(1);
    expect(o.intent!.budget).toBe(75);
    expect(o.intent!.subjects).toHaveLength(1);
  });
  it('parses composite turtle + house', () => {
    const o = parseNew('Create a green turtle with a tiny red house on its back');
    expect(o.intent!.subjects.map((s) => s.type)).toEqual(['turtle', 'house']);
    expect(o.intent!.subjects[1].relation).toBe('on');
    expect(o.intent!.subjects[0].colors.shell).toBe(2);
    // modifiers belong to the noun they precede
    expect(o.intent!.subjects[0].scale).toBe(1);
    expect(o.intent!.subjects[1].scale).toBe(0.6);
    expect(o.intent!.subjects[1].colors.wall ?? o.intent!.subjects[1].colors.roof).toBe(4);
  });
  it('parses colour + role for cars and hats', () => {
    const car = parseNew('Design a red sports car with black wheels').intent!.subjects[0];
    expect(car.colors.body).toBe(4);
    expect(car.colors.wheels).toBe(0);
    const t = parseNew('Build a small green turtle wearing a red hat').intent!.subjects[0];
    expect(t.features.hat).toBe(true);
    expect(t.colors.hat).toBe(4);
  });
  it('detects owned and hybrid modes and additional budgets', () => {
    expect(parseNew('Make a spaceship using only the bricks I already own').intent!.mode).toBe('owned');
    const h = parseNew('Create a miniature soccer stadium using my existing building sets and no more than $30 in additional pieces').intent!;
    expect(h.mode).toBe('hybrid');
    expect(h.budget).toBe(30);
    expect(h.budgetScope).toBe('additional');
    expect(h.subjects[0].type).toBe('stadium');
  });
  it('asks for clarification instead of guessing', () => {
    const o = parseNew('Create a personalized anniversary gift representing the location of our first date');
    // "anniversary" maps to the heart recipe — a supported, honest nearest alternative
    expect(o.intent?.subjects[0].type ?? 'none').toBe('heart');
    const o2 = parseNew('something with quantum flux');
    expect(o2.intent).toBeNull();
    expect(o2.clarification).toBeTruthy();
  });
  it('flags unsupported subjects rather than faking them', () => {
    const o = parseNew('castle with a dragon');
    expect(o.intent!.unsupported).toContain('dragon');
  });
  it('applies Scenario B modification preserving other features', () => {
    const a = parseNew('Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75.').intent!;
    const b = interpret('Make the towers taller, change the roofs to red, and keep both towers.', a);
    const s = b.intent!.subjects[0];
    expect(b.isNew).toBe(false);
    expect(s.params.towerHeight).toBeGreaterThan(7);
    expect(s.colors.roof).toBe(4);
    expect(s.params.towers).toBe(2);
    expect(s.features.drawbridge).toBe(true);
    expect(b.intent!.budget).toBe(75);
  });
  it('handles add/remove/cheaper/missing commands', () => {
    const a = parseNew('a house').intent!;
    expect(interpret('remove the windows', a).intent!.subjects[0].features.windows).toBe(false);
    const added = interpret('add a smaller tower on the left', a).intent!;
    expect(added.subjects).toHaveLength(2);
    expect(added.subjects[1].relation).toBe('left');
    expect(interpret('make it cheaper', a, { lastPrice: 60 }).intent!.budget).toBe(48);
    expect(interpret('show me which pieces I am missing', a).action).toBe('showMissing');
    expect(interpret('keep the design under $50', a).intent!.budget).toBe(50);
    expect(interpret('use only the bricks I already own', a).intent!.mode).toBe('owned');
  });
});

describe('every recipe generates a valid, connected model', () => {
  for (const r of RECIPES) {
    it(r.type, () => {
      const intent: DesignIntent = { subjects: [{ id: 'x', type: r.type, scale: 1, colors: {}, params: {}, features: {}, label: r.label, text: 'AB' }], mode: 'market', allowColorSubstitution: true, hollow: true, unsupported: [], notes: [] };
      const res = generateDesign(intent, emptyInventory(), cfg);
      expect(res.placements.length).toBeGreaterThan(5);
      expect(res.validation.floatingCount).toBe(0);
      expect(res.validation.connected).toBe(true);
      assertConsistent(res.placements, res as ReturnType<typeof gen>);
    });
  }
});

describe('smooth tiled tops', () => {
  for (const r of RECIPES) {
    it(`${r.type} stays valid with tiles`, () => {
      const intent: DesignIntent = { subjects: [{ id: 'x', type: r.type, scale: 1, colors: {}, params: {}, features: {}, label: r.label, text: 'AB' }], mode: 'market', allowColorSubstitution: true, hollow: true, unsupported: [], notes: [], smoothTops: true };
      const res = generateDesign(intent, emptyInventory(), cfg);
      const plain = generateDesign({ ...intent, smoothTops: false }, emptyInventory(), cfg);
      const tiles = res.placements.filter((p) => p.feature.endsWith('-tile'));
      expect(res.placements.length).toBe(plain.placements.length + tiles.length);
      expect(res.validation.floatingCount).toBe(0);
      expect(res.validation.connected).toBe(true);
      assertConsistent(res.placements, res as ReturnType<typeof gen>);
      // nothing rests on a tile, and no tile covers a display base
      for (const t of tiles) {
        expect(res.placements.some((p) => p.y === t.y + 1 && p.x <= t.x && t.x < p.x + p.w && p.z <= t.z && t.z < p.z + p.d)).toBe(false);
        expect(t.feature).not.toMatch(/base-tile$|stand-tile$/);
      }
    });
  }
  it('parser understands smooth finish requests and edits', () => {
    const o = parseNew('a small red house with a smooth tiled finish');
    expect(o.intent!.smoothTops).toBe(true);
    const off = interpret('show the studs again', o.intent);
    expect(off.intent!.smoothTops).toBe(false);
    expect(interpret('make the tops smooth finish', off.intent).intent!.smoothTops).toBe(true);
  });
  it('owned mode only uses tiles the customer owns', () => {
    const o = parseNew('a house using only my bricks with a smooth finish');
    const res = generateDesign(o.intent!, invWith('SAMPLE-STARTER'), cfg);
    expect(res.placements.filter((p) => p.feature.endsWith('-tile') && p.source !== 'owned')).toHaveLength(0);
  });
});

describe('plate layers', () => {
  const kind = (p: Placement) => PART_BY_ID[p.part]?.kind;
  const plateLayersOnlyHoldPlates = (ps: Placement[]) => {
    const plateYs = new Set(ps.filter((p) => kind(p) === 'plate').map((p) => p.y));
    return ps.every((p) => !plateYs.has(p.y) || kind(p) === 'plate' || kind(p) === 'tile');
  };
  it('display bases become thin plates and lower the model', () => {
    const r = gen('a small medieval castle with two towers, blue roofs and a drawbridge');
    expect(r.placements.filter((p) => p.y === 0).every((p) => kind(p) === 'plate')).toBe(true);
    expect(r.dims.hUnits).toBeCloseTo(r.dims.h - 2 / 3, 1);
    expect(plateLayersOnlyHoldPlates(r.placements)).toBe(true);
  });
  it('the car uses a plate chassis and roof', () => {
    const r = gen('a red car');
    const ys = new Set(r.placements.filter((p) => kind(p) === 'plate').map((p) => p.y));
    expect([...ys].sort()).toEqual([1, 4]);
    expect(r.validation.connected).toBe(true);
  });
  it('mixed scenes keep plate layers consistent and connected', () => {
    for (const t of ['a red car next to a small house', 'a green turtle with a tiny red house on its back', 'a castle with a tree on the right and a car in front']) {
      const r = gen(t);
      expect(plateLayersOnlyHoldPlates(r.placements)).toBe(true);
      expect(r.validation.floatingCount).toBe(0);
      assertConsistent(r.placements, r);
    }
  });
  it('owned mode falls back to bricks when the collection has no plates', () => {
    const o = parseNew('a small house using only my bricks');
    const r = generateDesign(o.intent!, invWith('SAMPLE-STARTER'), cfg);
    expect(r.shortfalls.reduce((a, s) => a + s.cells, 0)).toBe(0);
    expect(r.placements.every((p) => p.source === 'owned')).toBe(true);
  });
});

describe('generation scenarios', () => {
  it('A: castle under $75 produces a priced, consistent model', () => {
    const r = gen('Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75.');
    expect(r.placements.length).toBeGreaterThan(50);
    expect(r.placements.some((p) => p.feature === 'drawbridge')).toBe(true);
    expect(r.placements.some((p) => p.color === 1 && p.feature.includes('roof'))).toBe(true);
    expect(r.quotes.kit.price).toBeGreaterThan(0);
    if (r.status !== 'infeasible') expect(r.quotes.kit.price).toBeLessThanOrEqual(75);
    else expect(r.messages.join(' ')).toMatch(/couldn't get this under/);
    assertConsistent(r.placements, r);
  });
  it('B: modification changes geometry, quantities, price and steps', () => {
    const a = parseNew('Build me a small medieval castle with two towers, blue roofs, and a drawbridge').intent!;
    const ra = generateDesign(a, emptyInventory(), cfg);
    const b = interpret('Make the towers taller, change the roofs to red, and keep both towers.', a).intent!;
    const rb = generateDesign(b, emptyInventory(), cfg);
    expect(rb.placements.length).toBeGreaterThan(ra.placements.length);
    expect(rb.placements.some((p) => p.color === 4 && p.feature.includes('roof'))).toBe(true);
    expect(rb.placements.some((p) => p.color === 1 && p.feature.includes('roof'))).toBe(false);
    expect(rb.placements.some((p) => p.feature === 'drawbridge')).toBe(true);
    expect(rb.quotes.kit.price).not.toBe(ra.quotes.kit.price);
    expect(rb.steps.length).toBeGreaterThanOrEqual(ra.steps.length);
  });
  it('C: owned-only never exceeds inventory and costs nothing extra', () => {
    const inv = invWith('SAMPLE-STARTER');
    const stock = effectiveStock(inv);
    const r = gen('Build a house using only the bricks I already own', inv);
    if (r.status !== 'infeasible') {
      expect(r.placements.every((p) => p.source === 'owned')).toBe(true);
      expect(r.quotes.missing.pieces).toBe(0);
      const used = new Map<string, number>();
      for (const p of r.placements) used.set(`${p.part}|${p.color}`, (used.get(`${p.part}|${p.color}`) ?? 0) + 1);
      for (const [k, n] of used) expect(n).toBeLessThanOrEqual(stock.get(k) ?? 0);
      expect(r.validation.inventoryVerified).toBe(true);
    }
    const auto = autoOwned(inv, cfg, 3);
    expect(auto.length).toBeGreaterThan(0);
    for (const a of auto) {
      expect(a.placements.every((p) => p.source === 'owned')).toBe(true);
      expect(a.validation.inventoryVerified).toBe(true);
    }
  });
  it('D: hybrid counts owned vs missing exactly (5 needed, 3 owned → 2 missing)', () => {
    const placements: Placement[] = Array.from({ length: 5 }, (_, i) => ({ uid: `p${i}`, part: '3001', color: 4, x: i * 4, y: 0, z: 0, w: 4, d: 2, rot: 0, feature: 't', step: 1, source: i < 3 ? 'owned' : 'purchase' }));
    const bom = buildBom(placements, cfg);
    expect(bom[0].qty).toBe(5); expect(bom[0].owned).toBe(3); expect(bom[0].missing).toBe(2);
    const q = quote('missing', bom, placements, cfg);
    expect(q.partsCost).toBeCloseTo(2 * bom[0].unitPrice, 1);
    const full = quote('kit', bom, placements, cfg);
    expect(full.partsCost).toBeCloseTo(5 * bom[0].unitPrice, 1);

    // and via the decomposer: stock of 3 red 2x4 for a wall needing more
    const g = new VoxelGrid();
    for (let x = 0; x < 20; x++) for (let z = 0; z < 2; z++) g.set(x, 0, z, 4, 'wall');
    const stock = new Map([['3001|4', 3]]);
    const r = decompose(g, { mode: 'hybrid', stock, allowColorSubstitution: false, variant: 0 });
    expect(r.placements.filter((p) => p.source === 'owned').length).toBe(3);
    expect(stock.get('3001|4')).toBe(3); // caller's inventory not consumed
  });
  it('E: composes an unfamiliar turtle-with-house', () => {
    const r = gen('Create a green turtle with a tiny red house on its back');
    expect(r.placements.some((p) => p.feature.startsWith('house'))).toBe(true);
    expect(r.placements.some((p) => p.feature === 'shell')).toBe(true);
    expect(r.validation.floatingCount).toBe(0);
    assertConsistent(r.placements, r);
  });
  it('F: impossible request is reported, not faked', () => {
    const r = gen('Build a huge castle with four towers using only the bricks I own', invWith('SAMPLE-TINY'));
    expect(r.status).toBe('infeasible');
    expect(r.alternatives.length).toBeGreaterThan(0);
    const r2 = gen('Build a huge castle with four towers for under $5');
    expect(r2.status).toBe('infeasible');
    expect(r2.messages.join(' ')).toMatch(/couldn't get this under \$5/);
  });
  it('G: placements, BOM and instructions agree for a large composite build', () => {
    const r = gen('a large stadium with a tree on the left and a red car on the right');
    assertConsistent(r.placements, r);
    expect(r.validation.floatingCount).toBe(0); // side-by-side subjects may be separate assemblies (reported as a warning)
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
});

describe('inventory', () => {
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
    const xml = exportBrickLinkXml([{ part: '3001', color: 4, qty: 7 }]);
    const back = importBrickLinkXml(xml);
    expect(back.lines).toEqual([{ part: '3001', color: 4, qty: 7 }]);
  });
});

describe('pricing', () => {
  it('price yields the target contribution margin and handles impossible margins', () => {
    const r = gen('a house');
    const q = r.quotes.kit;
    expect(q.contributionMargin).toBeGreaterThanOrEqual(cfg.targetMargin - 0.01);
    expect(q.paymentFees).toBeCloseTo(q.price * cfg.paymentPct + cfg.paymentFixed, 2);
    const bad = quote('kit', r.bom, r.placements, { ...cfg, targetMargin: 0.99 });
    expect(bad.feasibleMargin).toBe(false);
    expect(Number.isNaN(bad.price)).toBe(true);
  });
  it('missing-parts quote never charges for owned parts', () => {
    const inv = invWith('SAMPLE-STARTER');
    const r = gen('a small red house, use my bricks and buy the rest', inv);
    const ownedCost = r.bom.reduce((a, l) => a + l.owned * l.unitPrice, 0);
    const missingCost = r.bom.reduce((a, l) => a + l.missing * l.unitPrice, 0);
    expect(r.quotes.missing.partsCost).toBeCloseTo(missingCost, 1);
    expect(r.quotes.kit.partsCost).toBeCloseTo(ownedCost + missingCost, 1);
    expect(r.ownedValue).toBeCloseTo(ownedCost, 1);
  });
});

describe('determinism', () => {
  it('same intent gives the same model', () => {
    const o = parseNew('a blue spaceship').intent!;
    const a = generateDesign(o, emptyInventory(), cfg), b = generateDesign(o, emptyInventory(), cfg);
    expect(a.placements.map((p) => `${p.part}${p.x}${p.y}${p.z}`)).toEqual(b.placements.map((p) => `${p.part}${p.x}${p.y}${p.z}`));
    expect(buildSubject(o.subjects[0]).size).toBeGreaterThan(0);
  });
});
