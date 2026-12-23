import { describe, expect, it } from 'vitest';
import { responseToIntent } from './designer';
import { generateDesign } from './generate';
import { emptyInventory } from './inventory';
import { DEFAULT_PRICING } from './pricing';

const flat = (points: number[], r = 0) => generateDesign(responseToIntent({ title: 'T', ops: [{ op: 'relief', points, r, h: 2, color: 'Black', label: 'backing' } as never] }, null).intent!, emptyInventory(), DEFAULT_PRICING);

describe('flat pictures hold together', () => {
  it.each([24, 28, 31, 32, 36, 40, 44])('square, disc and diamond, %i studs', (n) => {
    for (const r of [flat([0, 0, n, 0, n, n, 0, n]), flat([], n / 2), flat([n / 2, 0, n, n / 2, n / 2, n, 0, n / 2])]) {
      expect(r.validation.componentCount).toBe(1);
      expect(r.validation.geometryVerified).toBe(true);
      expect(r.script.reliefMismatch).toBeLessThan(0.08);
      expect(r.script.loosePartsRemoved).toEqual([]);
    }
  }, 20000);
});
