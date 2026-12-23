import { COLOR_BY_ID, colorName, isCurrent } from './catalog';
import { colorByName } from './script';
import type { ColorId, DesignIntent } from './types';

const ofName = (name: string) => (name ? colorByName(name) : undefined);

/** The colours a design was drawn in, most used first (by cells), each with one thing that has it. */
export function designColors(intent: DesignIntent, placed: { color: ColorId; w: number; d: number }[], swaps: { from: ColorId; to: ColorId }[] = []): ColorId[] {
  const drawn = new Set<ColorId>();
  for (const o of intent.script.ops) if (o.op !== 'cut') for (const c of [ofName(o.color), ofName(o.color2)]) if (c !== undefined) drawn.add(c);
  const area = new Map<ColorId, number>();
  // a colour the supplier did not have shows under the name it was drawn in, so it can still be picked
  const asDrawn = new Map(swaps.filter((s) => drawn.has(s.from) && !drawn.has(s.to)).map((s) => [s.to, s.from]));
  for (const p of placed) { const c = asDrawn.get(p.color) ?? p.color; if (drawn.has(c)) area.set(c, (area.get(c) ?? 0) + p.w * p.d); }
  return [...area].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

/** Colours a whole build can be made in: the smallest brick and plate are both sold in them now. */
export const paintable = (): ColorId[] => Object.values(COLOR_BY_ID).filter((c) => !c.trans && isCurrent('3005', c.id) && isCurrent('3024', c.id)).map((c) => c.id);

/** Every part drawn in one colour gets another. The shape stays exactly the same and no designer is needed. */
export function recolor(intent: DesignIntent, from: ColorId, to: ColorId): DesignIntent {
  const swap = (name: string) => (ofName(name) === from ? colorName(to) : name);
  return { ...intent, script: { ...intent.script, ops: intent.script.ops.map((o) => ({ ...o, color: swap(o.color), color2: swap(o.color2) })) } };
}
