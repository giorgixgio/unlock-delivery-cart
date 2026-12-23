export const NEW_YEAR_BUNDLE_SLUG = "3-nivti-29";
export const NEW_YEAR_BUNDLE_SKUS = ["dana", "stikeri"] as const;

/** The current two-SKU bundle. */
export function isNewYearBundleSkuSet(skus: unknown[]): boolean {
  const set = new Set(skus.map(String).filter(Boolean));
  return set.size === NEW_YEAR_BUNDLE_SKUS.length && NEW_YEAR_BUNDLE_SKUS.every((sku) => set.has(sku));
}

/** Preserve the original trio lane for historical orders; new bundles contain two SKUs. */
export function isCourierSingleLaneSkuSet(skus: unknown[]): boolean {
  const set = new Set(skus.map(String).filter(Boolean));
  return set.size <= 2 || (set.size === 3 && ["dana", "G888-T4656-0012_4", "stikeri"].every((sku) => set.has(sku)));
}
