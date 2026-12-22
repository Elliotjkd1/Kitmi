import { expect, it } from 'vitest';
import { IDEAS, buildIdea } from './ideas';

it.each(IDEAS)('example "$id" builds as one model with the piece count shown on the page', (idea) => {
  const r = buildIdea(idea);
  expect(r.pieces).toBe(idea.pieces);
  expect(r.validation.componentCount).toBe(1);
  expect(r.validation.floatingCount).toBe(0);
});
