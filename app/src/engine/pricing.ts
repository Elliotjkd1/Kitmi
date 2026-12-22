import type { BomLine, ColorId, PartId, Placement } from './types';
import { COLOR_BY_ID, PART_BY_ID } from './catalog';
import { extraColor } from './details';

/**
 * Transparent pricing. All numbers are CONFIGURABLE ESTIMATES (see docs/research/sourcing-fulfillment.md):
 * - genuine marketplace (BrickLink) ~ $0.10/piece average for common parts; 2x4 ~ $0.15 (verified price-guide level)
 * - compatible (Chinese supplier, landed) ~ $0.06/piece incl. assumed 25-35% duties
 * - USPS Ground Advantage commercial ~ $7.61-$10.67 (1 lb), Stripe 2.9% + $0.30, packaging ~ $2.25
 */
export type SupplierProfile = 'genuine-marketplace' | 'genuine-house-stock' | 'genuine-pab' | 'compatible';

export const SUPPLIERS: Record<SupplierProfile, { label: string; short: string; where: string; multiplier: number; inboundPerOrder: number; note: string }> = {
  'genuine-marketplace': { label: 'Genuine — marketplace (BrickLink/Brick Owl est.)', short: 'BrickLink / Brick Owl sellers', where: 'Genuine LEGO® elements bought for each order from independent BrickLink and Brick Owl sellers (new or used, by part number and colour).', multiplier: 1.0, inboundPerOrder: 12, note: 'Parts bought per order from ~3–4 sellers; inbound shipping ~$3–5 per seller (estimate).' },
  'genuine-house-stock': { label: 'Genuine — founder house stock (bulk est.)', short: 'Kitmi stock (planned)', where: 'Planned: packed from a Kitmi stock of genuine LEGO® elements bought in bulk lots from BrickLink sellers. This stock does not exist yet; until it does, parts would come from BrickLink / Brick Owl sellers.', multiplier: 0.7, inboundPerOrder: 0, note: 'Common parts pre-bought in bulk lots; requires upfront inventory.' },
  'genuine-pab': { label: 'Genuine — LEGO Pick a Brick (est.)', short: 'LEGO® Pick a Brick', where: 'New genuine LEGO® elements from LEGO® Pick a Brick. Its terms are for personal use, so this suits building it yourself, not resale.', multiplier: 1.5, inboundPerOrder: 0, note: 'Personal-use retail terms; NOT recommended for resale (see legal research).' },
  'compatible': { label: 'Compatible bricks (supplier est., landed)', short: 'Compatible-brick supplier', where: 'Third-party bricks that fit LEGO® bricks but are not made by the LEGO Group.', multiplier: 0.45, inboundPerOrder: 0, note: 'Third-party compatible elements; must be disclosed as not LEGO.' },
};

export interface PricingConfig {
  supplier: SupplierProfile;
  packaging: number; // per kit
  instructionsPrint: number; // printed booklet per kit
  laborRate: number; // $/hour
  laborBaseMin: number; // minutes per kit
  laborPerLotMin: number; // minutes per unique part/color lot (picking)
  laborPerPieceMin: number; // minutes per piece (counting/QC)
  paymentPct: number;
  paymentFixed: number;
  aiCostPerDesign: number;
  replacementPct: number; // allowance for missing/replacement parts, % of parts cost
  cac: number; // customer acquisition cost per order
  targetMargin: number; // contribution margin target (0..1)
  digitalPrice: number; // price of digital design + instructions
  freeShipping: boolean;
}

export const DEFAULT_PRICING: PricingConfig = {
  supplier: 'genuine-house-stock', // recommended early model: pre-bought "house palette" of common parts
  packaging: 2.25,
  instructionsPrint: 1.5,
  laborRate: 15,
  laborBaseMin: 8,
  laborPerLotMin: 0.75,
  laborPerPieceMin: 0.04,
  paymentPct: 0.029,
  paymentFixed: 0.3,
  aiCostPerDesign: 0,
  replacementPct: 0.03,
  cac: 10,
  targetMargin: 0.3,
  digitalPrice: 9,
  freeShipping: true,
};

/** Colour premium for less common colours (sample assumption). */
const COLOR_PREMIUM: Record<number, number> = { 47: 1.3, 320: 1.25, 272: 1.2, 322: 1.2, 29: 1.3, 27: 1.15, 288: 1.15, 25: 1.1 };

export function unitPrice(part: PartId, color: ColorId, cfg: PricingConfig): number {
  const base = PART_BY_ID[part]?.basePrice ?? 0.1;
  return round4(base * (COLOR_PREMIUM[color] ?? 1) * SUPPLIERS[cfg.supplier].multiplier);
}

export const isPremiumColor = (c: ColorId) => (COLOR_PREMIUM[c] ?? 1) > 1;

export function buildBom(placements: Placement[], cfg: PricingConfig): BomLine[] {
  const map = new Map<string, BomLine>();
  const add = (part: string, color: number, qty: number, owned: boolean) => {
    const k = `${part}|${color}`;
    const line = map.get(k) ?? { part, color, qty: 0, owned: 0, missing: 0, unitPrice: unitPrice(part, color, cfg), subtotal: 0, missingSubtotal: 0 };
    line.qty += qty;
    if (owned) line.owned += qty; else line.missing += qty;
    map.set(k, line);
  };
  for (const p of placements) {
    add(p.part, p.color, 1, p.source === 'owned');
    // separate elements that complete a special part (window glass, door, minifigure head and legs)
    for (const e of PART_BY_ID[p.part]?.extras ?? []) add(e.part, extraColor(p, e.color, e.part), e.qty, p.source === 'owned');
  }
  const lines = [...map.values()];
  for (const l of lines) { l.subtotal = round2(l.qty * l.unitPrice); l.missingSubtotal = round2(l.missing * l.unitPrice); }
  return lines.sort((a, b) => b.qty - a.qty || a.part.localeCompare(b.part) || a.color - b.color);
}

/** Estimated shipped weight (grams): ~0.55 g per stud of brick footprint + packaging. */
export function estimateWeightGrams(placements: Placement[]) {
  return Math.round(placements.reduce((a, p) => a + p.w * p.d * 0.55 + 0.4, 0) + 120);
}

export function shippingCost(grams: number) {
  const lb = grams / 453.6;
  if (lb <= 0.5) return 6.5;
  if (lb <= 1) return 8.6;
  if (lb <= 2) return 10.4;
  return round2(10.4 + Math.ceil(lb - 2) * 2.2);
}

export interface Quote {
  product: 'kit' | 'missing' | 'digital';
  pieces: number;
  lots: number;
  partsCost: number;
  inbound: number;
  packaging: number;
  instructions: number;
  labor: number;
  shipping: number;
  replacement: number;
  ai: number;
  cogs: number;
  price: number; // customer selling price
  paymentFees: number;
  cac: number;
  grossProfit: number;
  grossMargin: number;
  contribution: number;
  contributionMargin: number;
  feasibleMargin: boolean; // false when target margin + fee % >= 100%
}

/**
 * Price = (variable costs excl. % fees + fixed fee) / (1 - targetMargin - paymentPct)
 * which makes contribution / price == targetMargin exactly (before rounding up to .99).
 */
export function quote(product: Quote['product'], lines: BomLine[], placements: Placement[], cfg: PricingConfig): Quote {
  const useLines = product === 'missing' ? lines.filter((l) => l.missing > 0) : lines;
  const pieces = product === 'digital' ? 0 : useLines.reduce((a, l) => a + (product === 'missing' ? l.missing : l.qty), 0);
  const lots = product === 'digital' ? 0 : useLines.length;
  const partsCost = product === 'digital' ? 0 : round2(useLines.reduce((a, l) => a + (product === 'missing' ? l.missingSubtotal : l.subtotal), 0));
  const physical = product !== 'digital' && pieces > 0;
  const inbound = physical ? SUPPLIERS[cfg.supplier].inboundPerOrder : 0;
  const packaging = physical ? cfg.packaging : 0;
  const instructions = product === 'kit' ? cfg.instructionsPrint : 0;
  const labor = physical ? round2(((cfg.laborBaseMin + cfg.laborPerLotMin * lots + cfg.laborPerPieceMin * pieces) / 60) * cfg.laborRate) : 0;
  const weightPlacements = product === 'missing' ? placements.filter((p) => p.source !== 'owned') : placements;
  const shipping = physical ? shippingCost(estimateWeightGrams(weightPlacements)) : 0;
  const replacement = round2(partsCost * cfg.replacementPct);
  const ai = cfg.aiCostPerDesign;
  const cogs = round2(partsCost + inbound + packaging + instructions + labor + shipping + replacement);
  const variableExFees = cogs + ai + cfg.cac;
  const denom = 1 - cfg.targetMargin - cfg.paymentPct;
  let price: number;
  const feasibleMargin = denom > 0.01;
  if (product === 'digital') price = cfg.digitalPrice;
  else price = feasibleMargin ? Math.ceil((variableExFees + cfg.paymentFixed) / denom) - 0.01 : NaN;
  if (product !== 'digital' && price < 0.99) price = 0.99;
  const paymentFees = Number.isFinite(price) ? round2(price * cfg.paymentPct + cfg.paymentFixed) : NaN;
  const grossProfit = round2(price - cogs);
  const contribution = round2(price - cogs - paymentFees - ai - cfg.cac);
  return {
    product, pieces, lots, partsCost, inbound, packaging, instructions, labor, shipping, replacement, ai, cogs, price, paymentFees,
    cac: cfg.cac, grossProfit, grossMargin: price ? grossProfit / price : 0, contribution, contributionMargin: price ? contribution / price : 0, feasibleMargin,
  };
}

export const ownedValue = (lines: BomLine[]) => round2(lines.reduce((a, l) => a + l.owned * l.unitPrice, 0));

export const colorHex = (c: ColorId) => COLOR_BY_ID[c]?.hex ?? '#999999';
const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10000) / 10000;
