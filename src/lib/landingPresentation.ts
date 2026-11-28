/** No fabricated compare price: all displayed savings share the catalog reference. */
export function landingReference(price: number, compareAt?: number | null): number {
  return compareAt && Number.isFinite(compareAt) && compareAt > price ? compareAt : price;
}
export function landingSavings(total: number, reference: number): number {
  return reference > total && reference > 0 ? Math.round((1 - total / reference) * 100) : 0;
}
/** Round down, never inflate the actual number of delivered orders. */
export function deliveredCountFloor(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  const step = count >= 1000 ? 100 : count >= 100 ? 10 : 1;
  return Math.floor(count / step) * step;
}