export const NEW_YEAR_BUNDLE_SLUG = "3-nivti-29";
export const NEW_YEAR_BUNDLE_SKUS = ["dana", "G888-T4656-0012_4", "stikeri"] as const;

/** The fixed three-SKU set ships together in the single picking lane. */
export function isNewYearBundleSkuSet(skus: unknown[]): boolean {
  const set = new Set(skus.map(String).filter(Boolean));
  return set.size === NEW_YEAR_BUNDLE_SKUS.length && NEW_YEAR_BUNDLE_SKUS.every((sku) => set.has(sku));
}

/** Existing one/two-SKU orders keep their lane; only this exact trio is the new exception. */
export function isCourierSingleLaneSkuSet(skus: unknown[]): boolean {
  const set = new Set(skus.map(String).filter(Boolean));
  return set.size <= 2 || isNewYearBundleSkuSet([...set]);
}
