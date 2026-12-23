import type { DesignResult } from './generate';
import type { BuildOp } from './types';
import { colorByName } from './script';
import { colorName } from './catalog';

/** What a change does to a build, in words a person can check before keeping it. */
export interface Changes { facts: { label: string; before: string; after: string; same: boolean }[]; notes: string[] }

const usd = (n: number) => (Number.isFinite(n) ? `$${n.toFixed(2)}` : 'No price');
const groups = (ops: BuildOp[]) => {
  const m = new Map<string, BuildOp[]>();
  for (const o of ops) { const k = (o.label || o.op).trim().toLowerCase(); m.set(k, [...(m.get(k) ?? []), o]); }
  return m;
};
const paint = (o: BuildOp) => [o.color, o.color2].map((c) => (c ? colorName(colorByName(c) ?? -1) : '')).join('|');
const shape = (o: BuildOp) => JSON.stringify({ ...o, color: '', color2: '', label: '' });
const list = (xs: string[], max = 5) => (xs.length > max ? `${xs.slice(0, max).join(', ')} and ${xs.length - max} more` : xs.join(', '));

export function describeChanges(before: DesignResult, after: DesignResult): Changes {
  const row = (label: string, a: string, b: string) => ({ label, before: a, after: b, same: a === b });
  const cm = (r: DesignResult) => `${Math.round(r.dims.hUnits * 0.96)} cm`;
  const facts = [
    row('Pieces', String(before.pieces), String(after.pieces)),
    row('Full kit', usd(before.quotes.kit.price), usd(after.quotes.kit.price)),
    row('Height', cm(before), cm(after)),
    row('Steps', String(before.steps.length), String(after.steps.length)),
  ];
  const A = groups(before.intent.script.ops), B = groups(after.intent.script.ops);
  const added = [...B.keys()].filter((k) => !A.has(k)), removed = [...A.keys()].filter((k) => !B.has(k));
  const recolored: string[] = [], reshaped: string[] = [];
  for (const [k, now] of B) {
    const was = A.get(k);
    if (!was) continue;
    if (was.map(shape).join() !== now.map(shape).join()) reshaped.push(k);
    if (was.map(paint).join() !== now.map(paint).join()) {
      const a = paint(was[0]).split('|')[0], b = paint(now[0]).split('|')[0];
      recolored.push(a !== b ? `${k} (${a} to ${b})` : k);
    }
  }
  const notes: string[] = [];
  if (added.length) notes.push(`Added: ${list(added)}`);
  if (removed.length) notes.push(`Taken away: ${list(removed)}`);
  if (recolored.length) notes.push(`New color: ${list(recolored)}`);
  if (reshaped.length) notes.push(`Moved or reshaped: ${list(reshaped)}`);
  const a = before.intent, b = after.intent;
  if (!!a.smoothTops !== !!b.smoothTops) notes.push(b.smoothTops ? 'Smooth tops added' : 'Smooth tops taken off');
  if ((a.partSize ?? 'small') !== (b.partSize ?? 'small')) notes.push(b.partSize === 'mixed' ? 'Uses fewer, bigger bricks' : 'Uses small bricks for more detail');
  if (a.mode !== b.mode) notes.push(b.mode === 'market' ? 'All pieces new' : b.mode === 'hybrid' ? 'Uses your bricks first' : 'Uses only your bricks');
  if (a.budget !== b.budget) notes.push(b.budget ? `Budget ${usd(b.budget)}` : 'No budget');
  if (after.validation.componentCount > 1 || after.validation.floatingCount) notes.push('Careful: some parts are not attached in the new version');
  if (!notes.length) notes.push(facts.every((f) => f.same) ? 'Nothing changed in the build' : 'Small changes only');
  return { facts, notes };
}
