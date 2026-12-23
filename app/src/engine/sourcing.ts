import type { BomLine, ColorId, PartId } from './types';
import { CURRENT_FROM, PARTS_AS_OF, PRICED_AT, colorDistance, colorName, COLORS, inRecord, isCurrent, madeRecord, partName } from './catalog';

/**
 * Where every piece of a build would come from. Kitmi keeps no stock: a supplier sends the bricks to the customer and
 * the building plan is a separate download.
 *
 * The answers come from a dated record on this computer (parts-data.json), never from a live shop. A live source later
 * is another SupplyAdapter with `live: true`, called through the local proxy; nothing else has to change.
 */
export type SupplierProfile = 'compatible' | 'genuine-pab' | 'genuine-marketplace';

/** priced = seen in the shop with a price on that day; current = in recent sets, so most likely sold; older = no longer made; confirm = only the supplier can say; none = not known to exist. */
export type OfferStatus = 'priced' | 'current' | 'older' | 'confirm' | 'none';
export interface Offer { status: OfferStatus; can: boolean; element?: number; lastSeen?: number; price?: number }
export interface SupplyAdapter { id: SupplierProfile; live: boolean; offer(part: PartId, color: ColorId): Offer }

const look = (part: PartId, color: ColorId): Offer => {
  if (!inRecord(part)) return { status: 'confirm', can: true };
  const r = madeRecord(part, color);
  if (!r) return { status: 'none', can: false };
  const base = { lastSeen: r[0], element: r[1] };
  return r[2] ? { ...base, status: 'priced', can: true, price: r[2] } : { ...base, status: isCurrent(part, color) ? 'current' : 'older', can: true };
};

export const ADAPTERS: Record<SupplierProfile, SupplyAdapter> = {
  // new genuine pieces: retired ones are not sold any more
  'genuine-pab': { id: 'genuine-pab', live: false, offer: (p, c) => { const o = look(p, c); return o.status === 'older' ? { ...o, can: false } : o; } },
  // thousands of sellers, new and used: retired pieces too, so no element price from the brand's own shop
  'genuine-marketplace': { id: 'genuine-marketplace', live: false, offer: (p, c) => { const o = look(p, c); return o.status === 'priced' ? { ...o, status: 'current', price: undefined } : o; } },
  // publishes no parts list: a piece in current sets is a fair guess, and every order is quoted first
  compatible: { id: 'compatible', live: false, offer: (p, c) => { const o = look(p, c); return o.status === 'none' ? o : { status: 'confirm', can: o.status !== 'older', lastSeen: o.lastSeen }; } },
};

export interface SourcedLot extends Offer { part: PartId; color: ColorId; qty: number; instead?: string }
export interface Sourcing { supplier: SupplierProfile; live: boolean; asOf: string; pricedAt: string; lots: SourcedLot[]; gaps: SourcedLot[] }

/** Nearest colour (then nothing) the supplier could send this part in, in words the designer can act on. */
function insteadOf(a: SupplyAdapter, part: PartId, color: ColorId): string | undefined {
  const near = COLORS.filter((c) => !c.trans && a.offer(part, c.id).can).sort((x, y) => colorDistance(color, x.id) - colorDistance(color, y.id)).slice(0, 2);
  return near.length ? near.map((c) => c.name).join(' or ') : undefined;
}

/** Look up every piece that has to be bought. */
export function sourceLots(bom: BomLine[], supplier: SupplierProfile, adapter: SupplyAdapter = ADAPTERS[supplier]): Sourcing {
  const lots = bom.filter((l) => l.missing > 0).map((l): SourcedLot => { const o = adapter.offer(l.part, l.color); return { part: l.part, color: l.color, qty: l.missing, ...o, ...(o.can ? {} : { instead: insteadOf(adapter, l.part, l.color) }) }; });
  return { supplier, live: adapter.live, asOf: PARTS_AS_OF, pricedAt: PRICED_AT, lots, gaps: lots.filter((l) => !l.can) };
}

/** What the designer is told when a piece cannot be found. */
export const gapText = (s: Sourcing): string | null => (s.gaps.length ? `The supplier cannot send these pieces: ${s.gaps.slice(0, 6).map((g) => `${g.qty}x ${partName(g.part)} in ${colorName(g.color)}${g.instead ? ` (it exists in ${g.instead})` : ' (use another part)'}`).join('; ')}. Change the colour or the part in the ops that use them.` : null);

/** One line for people. Never says "in stock". */
export function sourcingLine(s: Sourcing): string {
  const n = s.lots.length, ok = n - s.gaps.length;
  if (!n) return 'You have every piece, so nothing has to be sent.';
  const kinds = `${n} ${n === 1 ? 'kind' : 'kinds'} of piece`;
  if (s.gaps.length) return `${ok} of ${kinds} can be ordered. ${s.gaps.length} cannot, so ask for a change first.`;
  if (s.supplier === 'compatible') return `All ${kinds} were in sets made since ${CURRENT_FROM}. The supplier confirms them in a quote.`;
  const priced = s.lots.filter((l) => l.status === 'priced').length;
  if (s.supplier === 'genuine-pab') return `All ${kinds} were in sets made since ${CURRENT_FROM}. ${priced ? `${priced} had a shop price on ${day(s.pricedAt)}; check the rest.` : 'Check them in the shop.'}`;
  const old = s.lots.filter((l) => l.status === 'older').length;
  return `All ${kinds} really exist.${old ? ` ${old} ${old === 1 ? 'is' : 'are'} no longer made, so only resellers have ${old === 1 ? 'it' : 'them'}.` : ''}`;
}
export const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
