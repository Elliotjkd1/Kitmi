/**
 * "Words become pieces": the size, budget and "my bricks" that Kitmi can see in the typed idea. It only edits the text;
 * the designer still reads the whole sentence and decides.
 */
export interface Heard { id: 'size' | 'mine' | 'budget'; label: string; hint: string; next: string } // next = the text after a tap
export interface Missing { id: Heard['id']; label: string; next: string }

const SIZE = /(\d{2,4})(\s*-?\s*(?:pieces?|pcs|bricks)\b)/i;
const BUDGET = /\$\s?(\d+)/;
const MINE = /,?\s*\b(?:using |use |with |from )?(?:only |just )?(?:using |use |with |from )?my (?:own )?(?:bricks|pieces)(?: first)?/i;
const after = (steps: number[], n: number) => steps.find((s) => s > n) ?? steps[0];

export function hear(text: string): { heard: Heard[]; missing: Missing[] } {
  const heard: Heard[] = [], missing: Missing[] = [], t = text.trim();
  if (!t) return { heard, missing };
  const add = (id: Heard['id'], label: string, words: string) => missing.push({ id, label, next: `${t.replace(/[.,;]+$/, '')}, ${words}` });
  const size = SIZE.exec(text), mine = MINE.exec(text), budget = BUDGET.exec(text);
  if (size) heard.push({ id: 'size', label: `${size[1]} pieces`, hint: 'Tap to change the size', next: text.replace(size[0], () => `${after([60, 150, 350, 600], Number(size[1]))}${size[2]}`) });
  else add('size', 'Size', 'about 150 pieces');
  if (mine) heard.push({ id: 'mine', label: /only|just/i.test(mine[0]) ? 'only my bricks' : 'my bricks first', hint: 'Tap to remove', next: text.replace(mine[0], '').trim() });
  else add('mine', 'Use my bricks', 'using my bricks first');
  if (budget) heard.push({ id: 'budget', label: `up to $${budget[1]}`, hint: 'Tap to change', next: text.replace(budget[0], () => `$${after([40, 60, 100], Number(budget[1]))}`) });
  else add('budget', 'Budget', 'under $60');
  return { heard, missing };
}
