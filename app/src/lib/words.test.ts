import { expect, it } from 'vitest';
import { hear } from './words';

const labels = (t: string) => hear(t).heard.map((h) => h.label);

it('shows nothing until something is typed', () => expect(hear('  ')).toEqual({ heard: [], missing: [] }));
it('hears size, budget and own bricks', () => {
  expect(labels('A 600 piece Tudor home under $75 using only my bricks')).toEqual(['600 pieces', 'only my bricks', 'up to $75']);
  expect(labels('A fox in my garden for 2 people')).toEqual([]);
});
it('a tap edits only its own words', () => {
  const { heard } = hear('A cottage, about 150 pieces, using my bricks first, under $60');
  expect(heard.find((h) => h.id === 'size')!.next).toBe('A cottage, about 350 pieces, using my bricks first, under $60');
  expect(heard.find((h) => h.id === 'mine')!.next).toBe('A cottage, about 150 pieces, under $60');
  expect(heard.find((h) => h.id === 'budget')!.next).toBe('A cottage, about 150 pieces, using my bricks first, under $100');
});
it('every added phrase is heard again', () => {
  let t = 'A cottage.';
  for (const id of ['size', 'mine', 'budget'] as const) t = hear(t).missing.find((m) => m.id === id)!.next;
  expect(t).toBe('A cottage, about 150 pieces, using my bricks first, under $60');
  expect(hear(t).missing).toEqual([]);
});
