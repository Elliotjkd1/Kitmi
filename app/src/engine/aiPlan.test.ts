import { describe, expect, it } from 'vitest';
import { AI_PLAN_SCHEMA, buildSystemPrompt, buildUserMessage, planToOutcome, type AiPlan } from './aiPlan';
import { generateDesign } from './generate';
import { DEFAULT_PRICING } from './pricing';
import { emptyInventory } from './inventory';
import { RECIPES } from './templates';

const base: AiPlan = {
  action: 'new', clarification: '', mode: 'market', budget: 75, budgetScope: 'total', allowColorSubstitution: true, smoothTops: false, unsupported: [], summary: 'A castle.',
  subjects: [{ type: 'castle', scale: 0.75, relation: 'primary', label: 'Medieval castle', text: '', colors: [{ role: 'roof', color: 'Blue' }], params: [{ name: 'towers', value: 2 }], features: [{ name: 'drawbridge', enabled: true }] }],
};

describe('AI plan contract', () => {
  it('schema lists every recipe and the prompt mentions every subject', () => {
    expect(AI_PLAN_SCHEMA.properties.subjects.items.properties.type.enum).toEqual(RECIPES.map((r) => r.type));
    const p = buildSystemPrompt();
    for (const r of RECIPES) expect(p).toContain(`- ${r.type} (`);
  });

  it('turns a valid plan into a buildable intent', () => {
    const out = planToOutcome(base, null, 'castle');
    expect(out.isNew).toBe(true);
    const s = out.intent!.subjects[0];
    expect(s.colors.roof).toBe(1);
    expect(s.params.towers).toBe(2);
    expect(s.features.drawbridge).toBe(true);
    expect(out.intent!.budget).toBe(75);
    const r = generateDesign(out.intent!, emptyInventory(), DEFAULT_PRICING);
    expect(r.placements.length).toBeGreaterThan(20);
    expect(r.validation.floatingCount).toBe(0);
  });

  it('drops or clamps anything outside the catalogue', () => {
    const bad = { ...base, budget: -5, subjects: [
      { ...base.subjects[0], scale: 9, colors: [{ role: 'laser', color: 'Red' }, { role: 'wall', color: 'Plaid' }], params: [{ name: 'towers', value: 40 }, { name: 'moat', value: 1 }], features: [{ name: 'dragon', enabled: true }] },
      { ...base.subjects[0], type: 'dragon' as never, relation: 'left' as const },
    ] };
    const out = planToOutcome(bad, null);
    const s = out.intent!.subjects[0];
    expect(out.intent!.subjects).toHaveLength(1);
    expect(s.scale).toBe(2);
    expect(s.params.towers).toBe(4);
    expect(s.colors).toEqual({});
    expect(s.features).toEqual({});
    expect(out.intent!.budget).toBeUndefined();
    expect(out.changes.join(' ')).toMatch(/limited to 4/);
  });

  it('keeps subject ids on edits, attaches extra subjects, and handles non-design actions', () => {
    const first = planToOutcome(base, null).intent!;
    const edit = planToOutcome({ ...base, action: 'edit', subjects: [base.subjects[0], { ...base.subjects[0], type: 'tree', relation: 'right', colors: [], params: [], features: [] }] }, first);
    expect(edit.isNew).toBe(false);
    expect(edit.intent!.subjects[0].id).toBe(first.subjects[0].id);
    expect(edit.intent!.subjects[1].attachTo).toBe(first.subjects[0].id);
    expect(planToOutcome({ ...base, action: 'show_missing' }, first).action).toBe('showMissing');
    expect(planToOutcome({ ...base, action: 'clarify', clarification: 'What size?' }, null).clarification).toBe('What size?');
    expect(planToOutcome({ ...base, action: 'build_from_owned' }, null).action).toBe('autoOwned');
    expect(() => planToOutcome('nonsense', null)).toThrow();
  });

  it('sanitises sign text and includes the current design in edit prompts', () => {
    const out = planToOutcome({ ...base, subjects: [{ ...base.subjects[0], type: 'sign', text: 'j&m <script>' }] }, null);
    expect(out.intent!.subjects[0].text).toBe('J&M SCRIPT');
    expect(buildUserMessage('make it red', out.intent)).toContain('"type":"sign"');
  });
});
