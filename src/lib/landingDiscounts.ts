/**
 * Quantity-based discount logic for /p/... landing pages.
 * 
 * Rules:
 *   1 qty = base price (no discount)
 *   2 qty = 20% off total
 *   3 qty = 35% off total
 */

const DISCOUNT_MAP: Record<number, number> = {
  1: 0,
  2: 20,
  3: 35,
};

// Per-SKU discount overrides (softer rates for specific landing pages).
const WOOD_DISC_SKU = 'G888-T4656-0012_4';
const SKU_DISCOUNT_OVERRIDES: Record<string, Record<number, number>> = {
  // Wood disc packs of 3 (exact totals pinned in SKU_FIXED_TOTALS: 3 = 29, 6 = 49, 9 = 65).
  [WOOD_DISC_SKU]: { 1: 0, 2: 20, 3: 59, 6: 65, 9: 69 },
  stikeri: { 1: 0, 2: 20, 3: 49, 4: 51 },
};
/** Exact pack prices that win over the percentage maths. */
const SKU_FIXED_TOTALS: Record<string, Record<number, number>> = { [WOOD_DISC_SKU]: { 3: 29, 6: 49, 9: 65 }, stikeri: { 1: 24, 3: 37, 4: 47 } };

/** Quantity choices shown on landings (wood disc: packs of 3). */
const SKU_QTY_OPTIONS: Record<string, number[]> = { [WOOD_DISC_SKU]: [3, 6, 9], stikeri: [1, 3, 4] };
export function getLandingQtyOptions(sku?: string): number[] {
  return (sku && SKU_QTY_OPTIONS[String(sku)]) || [1, 2, 3];
}
/** Pre-selected landing quantity (first option; 3 for the wood disc). */
export const getDefaultLandingQty = (sku?: string) => getLandingQtyOptions(sku)[0];

/** Returns the discount percentage for a given quantity (0, 20, or 35; per-SKU override if set). */
export function getQtyDiscountPct(qty: number, sku?: string): number {
  const override = sku ? SKU_DISCOUNT_OVERRIDES[String(sku)] : undefined;
  const map = override || DISCOUNT_MAP;
  if (map[qty] !== undefined) return map[qty];
  if (!override) return 0;
  // Between override tiers (e.g. 4 discs), keep the best lower tier's rate.
  const lower = Object.keys(map).map(Number).filter((k) => k <= qty);
  return lower.length ? map[Math.max(...lower)] : 0;
}

/** Returns the discounted total for a given base price and quantity. */
export function getDiscountedTotal(basePrice: number, qty: number, sku?: string): number {
  const fixed = sku ? SKU_FIXED_TOTALS[String(sku)]?.[qty] : undefined;
  if (fixed !== undefined) return fixed;
  const pct = getQtyDiscountPct(qty, sku);
  const raw = basePrice * qty * (1 - pct / 100);
  return roundLandingSubtotal(raw, sku);
}

/** SKUs whose quantity totals are always rounded UP to the next whole GEL. */
const CEIL_QUANTITY_SKUS = new Set(['testdana', 'dana', 'stikeri', WOOD_DISC_SKU]);

/** Shared offer/checkout rounding, including custom discounts such as 1+1. */
export function roundLandingSubtotal(raw: number, sku?: string): number {
  const total = Math.round(raw * 100) / 100;
  return sku && CEIL_QUANTITY_SKUS.has(String(sku)) ? Math.ceil(total) : total;
}

/** Returns the undiscounted (original) total. */
export function getOriginalTotal(basePrice: number, qty: number): number {
  return Math.round(basePrice * qty * 100) / 100;
}

/** Highest quantity tier defined for a SKU (usually 3). */
export function getMaxTierQty(sku?: string): number {
  const map = (sku && SKU_DISCOUNT_OVERRIDES[String(sku)]) || DISCOUNT_MAP;
  return Math.max(...Object.keys(map).map(Number));
}

/**
 * Line total for ANY quantity, matching the storefront tiers.
 * Up to the max tier (3) it uses the tier price exactly.
 * Above it, every extra unit is priced at the best (cheapest) per-unit tier price,
 * so operators adding units never create a price the customer wouldn't have seen.
 */
export function getTieredLineTotal(basePrice: number, qty: number, sku?: string): number {
  if (qty <= 0) return 0;
  const maxTier = getMaxTierQty(sku);
  if (qty <= maxTier) return getDiscountedTotal(basePrice, qty, sku);
  const bestUnit = getDiscountedTotal(basePrice, maxTier, sku) / maxTier;
  const raw = getDiscountedTotal(basePrice, maxTier, sku) + bestUnit * (qty - maxTier);
  return Math.round(raw * 100) / 100;
}

/** Effective per-unit price for a quantity, following the tiers. */
export function getTieredUnitPrice(basePrice: number, qty: number, sku?: string): number {
  if (qty <= 0) return basePrice;
  return Math.round((getTieredLineTotal(basePrice, qty, sku) / qty) * 100) / 100;
}
