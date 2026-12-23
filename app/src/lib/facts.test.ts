import { expect, it } from 'vitest';
import { generateDesign } from '../engine/generate';
import { emptyInventory } from '../engine/inventory';
import { DEFAULT_PRICING } from '../engine/pricing';
import type { DesignIntent } from '../engine/types';
import type { Project } from '../state/store';
import { designedBy, stepPieces } from './facts';
import { IDEAS, ideaIntent } from './ideas';

const intent = (color: string) => ({ script: { ops: [{ op: 'box', color }] } }) as unknown as DesignIntent;
const reply = (at: number, by?: string) => ({ id: `m${at}`, role: 'assistant' as const, text: '', at, details: by ? [`Designed by ${by}.`] : ['A setting changed.'] });

it('credits the model that designed the version on show, also after a restore or a changed setting', () => {
  const p = { versions: [{ id: 'a', at: 1000, intent: intent('Red'), summary: '' }, { id: 'b', at: 9000, intent: intent('Blue'), summary: '' }], chat: [reply(999, 'model one'), reply(8999, 'model two')] } as unknown as Project;
  expect(designedBy(p)).toBe('model two');
  p.versions.push({ id: 'c', at: 20000, intent: { ...intent('Red'), mode: 'hybrid' } as DesignIntent, summary: '' }); p.chat.push(reply(19999));
  expect(designedBy(p)).toBe('model one');
});

it('the steps add up to the parts list for real designs', () => {
  for (const idea of IDEAS) {
    const r = generateDesign(ideaIntent(idea), emptyInventory(), DEFAULT_PRICING), at = new Map(r.placements.map((p) => [p.uid, p]));
    expect(r.steps.flatMap((s) => stepPieces(s.uids.map((u) => at.get(u)!))).reduce((a, k) => a + k.qty, 0)).toBe(r.pieces);
  }
});
