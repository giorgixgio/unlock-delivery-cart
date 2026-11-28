import { describe, it, expect } from 'vitest';
import { deliveredCountFloor, landingReference, landingSavings } from '@/lib/landingPresentation';
import { getDiscountedTotal } from '@/lib/landingDiscounts';

describe('catalog compare price consistency', () => {
  it('uses 56 as the reference for a 24 GEL product across all quantities', () => {
    const reference = landingReference(24, 56);
    expect(reference).toBe(56);
    expect(landingSavings(24, reference)).toBe(57);
    expect(reference * 2).toBe(112);
    expect(landingSavings(getDiscountedTotal(24, 2), reference * 2)).toBe(66);
    expect(reference * 3).toBe(168);
    expect(landingSavings(getDiscountedTotal(24, 3), reference * 3)).toBe(72);
  });
  it('does not generate a compare price when none is configured', () => {
    expect(landingReference(24, null)).toBe(24);
    expect(landingSavings(24, landingReference(24, null))).toBe(0);
  });
});
describe('delivered-order count', () => {
  it('rounds down and never invents customers', () => {
    expect(deliveredCountFloor(0)).toBe(0);
    expect(deliveredCountFloor(37)).toBe(37);
    expect(deliveredCountFloor(199)).toBe(190);
    expect(deliveredCountFloor(1299)).toBe(1200);
    expect(deliveredCountFloor(Number.NaN)).toBe(0);
  });
});