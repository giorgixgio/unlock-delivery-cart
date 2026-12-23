/**
 * Landing price split tests: a share of visitors sees a different single-unit price.
 * The arm sticks to the visitor (localStorage + cookie); orders carry a `price_test:<sku>_<price>` tag.
 */
import type { Product } from "@/lib/constants";
import { getTieredLineTotal } from "@/lib/landingDiscounts";

export interface PriceTest {
  /** Single-unit price shown to the test arm. */
  testPrice: number;
  /** Share of visitors (0..1) that sees `testPrice`. */
  share: number;
  /** Inactive tests stop assigning visitors but still price old orders correctly for staff. */
  active: boolean;
}

export const PRICE_TESTS: Record<string, PriceTest> = {
  dana: { testPrice: 19, share: 0.5, active: false },
};

export type PriceArm = "test" | "control";

export const pickPriceArm = (rand: number, share: number): PriceArm => (rand < share ? "test" : "control");

export const priceTestTag = (sku: string, price: number) => `price_test:${sku}_${price}`;

const storageKey = (sku: string) => `price_test_${sku}`;
const isArm = (v: unknown): v is PriceArm => v === "test" || v === "control";

function readArm(sku: string): PriceArm | null {
  try {
    const stored = window.localStorage.getItem(storageKey(sku));
    if (isArm(stored)) return stored;
  } catch {}
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${storageKey(sku)}=(test|control)`));
    if (m && isArm(m[1])) return m[1];
  } catch {}
  return null;
}

function saveArm(sku: string, arm: PriceArm) {
  try { window.localStorage.setItem(storageKey(sku), arm); } catch {}
  try { document.cookie = `${storageKey(sku)}=${arm}; path=/; max-age=${400 * 86400}; SameSite=Lax`; } catch {}
}

const armCache = new Map<string, PriceArm>();

/** Sticky arm for this visitor. `?price_test=test|control` forces an arm (owner preview). */
export function getPriceArm(sku: string, test: PriceTest): PriceArm {
  let forced: string | null = null;
  try { forced = new URLSearchParams(window.location.search).get("price_test"); } catch {}
  if (isArm(forced)) { armCache.set(sku, forced); saveArm(sku, forced); return forced; }
  const cached = armCache.get(sku);
  if (cached) return cached;
  const arm = readArm(sku) ?? pickPriceArm(Math.random(), test.share);
  armCache.set(sku, arm);
  saveArm(sku, arm);
  return arm;
}

/** Pure: the product as one arm sees it, tagged so the order records the arm. */
export function applyPriceArm<T extends Product>(product: T, test: PriceTest, arm: PriceArm): T {
  const sku = String(product.sku);
  const price = arm === "test" ? test.testPrice : product.price;
  return { ...product, price, priceTestTag: priceTestTag(sku, price) };
}

/** Product as this visitor should see it; untouched when its SKU has no active test. */
export function withPriceTest<T extends Product>(product: T): T {
  const sku = String(product.sku ?? "");
  const test = PRICE_TESTS[sku];
  if (!test || !test.active) return product;
  return applyPriceArm(product, test, getPriceArm(sku, test));
}

/**
 * Single-unit base price staff tools must use when re-pricing a line: the test price
 * when the line was sold at it, otherwise the catalog price.
 */
export function tierBasePrice(sku: string | null | undefined, catalogPrice: number, quantity: number, lineTotal: number): number {
  const test = sku ? PRICE_TESTS[String(sku)] : undefined;
  if (!test || quantity <= 0) return catalogPrice;
  const atTest = getTieredLineTotal(test.testPrice, quantity, String(sku));
  return Math.abs(atTest - Number(lineTotal)) < 0.01 ? test.testPrice : catalogPrice;
}
