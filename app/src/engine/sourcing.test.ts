import { describe, expect, it } from 'vitest';
import { PARTS, PART_BY_ID, isAvailable, isCurrent, buyingNew } from './catalog';
import { generateDesign } from './generate';
import { emptyInventory } from './inventory';
import { DEFAULT_PRICING, SUPPLIERS } from './pricing';
import { designColors, recolor } from './recolor';
import { ADAPTERS, gapText, sourceLots, sourcingLine, type SupplyAdapter } from './sourcing';
import { tudorExample } from './samples';
import { turnCell } from './turn';
import type { BomLine, Facing, Placement } from './types';
import { gripCells, studCells } from './validate';

const cfg = DEFAULT_PRICING;
const build = (over = {}) => generateDesign({ ...tudorExample(), ...over }, emptyInventory(), cfg);
const line = (part: string, color: number, qty = 1, missing = qty) => ({ part, color, qty, owned: qty - missing, missing, unitPrice: 0, subtotal: 0, missingSubtotal: 0 }) as BomLine;

describe('finding pieces', () => {
  it('every piece of a build can be sent by the chosen supplier', () => {
    for (const supplier of Object.keys(SUPPLIERS) as (keyof typeof SUPPLIERS)[]) {
      const r = generateDesign(tudorExample(), emptyInventory(), { ...cfg, supplier });
      expect(r.sourcing.gaps).toEqual([]);
      expect(r.sourcing.lots.reduce((a, l) => a + l.qty, 0)).toBe(r.pieces);
      expect(r.sourcing.live).toBe(false);
      expect(r.validation.componentCount).toBe(1);
    }
  });
  it('retired pieces are only for resellers', () => {
    expect(isCurrent('3002', 320)).toBe(false); // Dark Red 2 x 3, last in a set in 2005
    expect(isAvailable('3002', 320)).toBe(true);
    expect(buyingNew(true, () => isAvailable('3002', 320))).toBe(false);
    expect(isAvailable('3002', 320)).toBe(true); // and the rule does not stick
    expect(ADAPTERS['genuine-marketplace'].offer('3002', 320).can).toBe(true);
    expect(ADAPTERS['genuine-pab'].offer('3002', 320).can).toBe(false);
  });
  it('a piece the supplier does not have is named, with a color that exists', () => {
    const none: SupplyAdapter = { id: 'compatible', live: false, offer: (_, c) => ({ status: c === 4 ? 'none' : 'confirm', can: c !== 4 }) };
    const s = sourceLots([line('3001', 4, 3), line('3001', 15)], 'compatible', none);
    expect(s.gaps).toHaveLength(1);
    expect(gapText(s)).toMatch(/3x Brick 2 x 4 in Red \(it exists in /);
    expect(sourcingLine(s)).toMatch(/1 cannot/);
  });
  it('owned pieces are never looked up, and nothing claims to be in stock', () => {
    const s = sourceLots([line('3001', 4, 3, 0)], 'compatible');
    expect(s.lots).toEqual([]);
    expect(sourcingLine(sourceLots([line('3001', 4, 3)], 'compatible'))).not.toMatch(/in stock/i);
  });
});

describe('recoloring', () => {
  it('changes one color everywhere and nothing else', () => {
    const r = build(), [from] = designColors(r.intent, r.placements), to = 378;
    const r2 = generateDesign(recolor(r.intent, from, to), emptyInventory(), cfg);
    expect(r2.placements.some((p) => p.color === from && designColors(r.intent, r.placements).includes(p.color))).toBe(false);
    expect(r2.placements.some((p) => p.color === to)).toBe(true);
    expect(r2.dims).toEqual(r.dims);
    expect(r2.validation.componentCount).toBe(1);
  });
});

describe('shaped parts', () => {
  const at = (part: string, facing: Facing): Placement => { const d = PART_BY_ID[part], t = facing === 'E' || facing === 'W'; return { uid: 'a', part, color: 4, x: 0, y: 0, z: 0, w: t ? d.d : d.w, d: t ? d.w : d.d, rot: t ? 90 : 0, facing, feature: '', step: 1, source: 'purchase', flat: true }; };
  it('studs and grips stay inside the part whichever way it faces', () => {
    for (const p of PARTS.filter((x) => x.look === 'shape')) for (const f of ['S', 'E', 'N', 'W'] as Facing[]) {
      const pl = at(p.id, f);
      for (const [x, z] of [...studCells(pl), ...gripCells(pl)]) expect(x >= 0 && z >= 0 && x < pl.w && z < pl.d, `${p.id} ${f}`).toBe(true);
    }
  });
  it('a full turn brings a cell home, and north is opposite south', () => {
    expect(turnCell([0, 0], 2, 4, 'N')).toEqual([1, 3]);
    expect(turnCell([1, 3], 2, 4, 'N')).toEqual([0, 0]);
  });
  it('left and right wedges mirror each other', () => {
    for (const [l, r] of [['41770', '41769'], ['54384', '54383'], ['43723', '43722'], ['24299', '24307']]) {
      const a = PART_BY_ID[l], b = PART_BY_ID[r], mir = a.studMask!.map(([x, z]) => `${a.w - 1 - x},${z}`).sort();
      expect(b.studMask!.map((c) => c.join()).sort()).toEqual(mir);
    }
  });
});
