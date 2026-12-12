import type { CartItem, Product } from "@/lib/constants";
import {
  NEW_YEAR_BUNDLE_SLUG,
  NEW_YEAR_BUNDLE_SKUS,
  isCourierSingleLaneSkuSet,
  isNewYearBundleSkuSet,
} from "../../supabase/functions/_shared/newYearBundle";

export { NEW_YEAR_BUNDLE_SLUG, NEW_YEAR_BUNDLE_SKUS, isCourierSingleLaneSkuSet, isNewYearBundleSkuSet };

export const NEW_YEAR_BUNDLE_PRICE = 29;
export const NEW_YEAR_BUNDLE_CAP = 107;
/** Frozen customer-facing counter: it never moves as orders arrive. */
export const NEW_YEAR_BUNDLE_DISPLAY_REMAINING = 73;
export const NEW_YEAR_BUNDLE_BASE_SKU = "dana";
export const NEW_YEAR_BUNDLE_BASE_HANDLE = "satori-მრავალფუნქციური-სამზარეულოს-ხელსაწყო";

export interface NewYearBundlePresentation {
  type: "new-year-bundle";
  products: Product[];
  heroImage?: string;
}

/** Resolve the live catalog rows; never substitute a hardcoded catalog total. */
export function resolveNewYearBundleProducts(catalog: Product[] | undefined): Product[] | null {
  if (!catalog) return null;
  const products = NEW_YEAR_BUNDLE_SKUS.map((sku) => catalog.find((product) => product.sku === sku));
  return products.every((product): product is Product => !!product) ? products as Product[] : null;
}

export function newYearBundleCatalogTotal(products: Product[]): number {
  return resolveNewYearBundleProducts(products)?.reduce((sum, product) => sum + Number(product.price || 0), 0) ?? 0;
}

/** One paid Dana line plus two real zero-price gift lines for warehouse/accounting. */
export function buildNewYearBundleOrderItems(products: Product[]): CartItem[] {
  const resolved = resolveNewYearBundleProducts(products);
  if (!resolved) throw new Error("New Year bundle catalog is incomplete");
  return resolved.map((product) => {
    const paid = product.sku === NEW_YEAR_BUNDLE_BASE_SKU;
    return {
      product: { ...product, price: paid ? NEW_YEAR_BUNDLE_PRICE : 0 },
      quantity: 1,
      isGift: !paid,
    };
  });
}

export function newYearBundleRemaining(orderCount: number): number {
  return Math.max(0, NEW_YEAR_BUNDLE_CAP - Math.max(0, Math.trunc(orderCount)));
}

/** Frozen display count; the database's real 107-order sales cap is unchanged. */
export function newYearBundleDisplayRemaining(): number {
  return NEW_YEAR_BUNDLE_DISPLAY_REMAINING;
}
