export const REVIEW_CATEGORIES = ["untouched", "opened", "retry", "due", "scheduled", "held", "other"] as const;
export type ReviewCategory = typeof REVIEW_CATEGORIES[number];
export interface AdminOrderCounts {
  review: number;
  ready: number;
  fulfilled: number;
  returns: number;
  breakdown: Record<ReviewCategory, number>;
}

/** Allocate rounding without letting the displayed breakdown differ from its total. */
export function displayedOrderCounts(raw: AdminOrderCounts, apply: (n: number) => number): AdminOrderCounts {
  const total = apply(raw.review);
  const scale = raw.review > 0 ? total / raw.review : 0;
  const parts = REVIEW_CATEGORIES.map(key => ({ key, exact: raw.breakdown[key] * scale }));
  const breakdown = Object.fromEntries(parts.map(p => [p.key, Math.floor(p.exact)])) as Record<ReviewCategory, number>;
  let remainder = total - Object.values(breakdown).reduce((sum, n) => sum + n, 0);
  for (const part of [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (remainder <= 0) break;
    breakdown[part.key] += 1;
    remainder -= 1;
  }
  return { review: total, ready: apply(raw.ready), fulfilled: apply(raw.fulfilled), returns: raw.returns, breakdown };
}