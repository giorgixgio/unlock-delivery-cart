import { describe, expect, it } from 'vitest';
import { getLandingQtyOptions, getDiscountedTotal, getTieredLineTotal } from '@/lib/landingDiscounts';
import { normalizeOrderAmounts } from '@/lib/orderPricing';
import { skuWithQtyText } from '../../supabase/functions/_shared/courierLabel';

describe('Stikeri Option A', () => {
  it('offers final quantities 1, 3 and 4, never tier indexes', () => {
    expect(getLandingQtyOptions('stikeri')).toEqual([1, 3, 4]);
  });
  it.each([[1, 24, 30], [3, 37, 43], [4, 47, 53]])(
    '%i pieces carry %i GEL revenue and %i GEL COD with delivery', (qty, subtotal, total) => {
      expect(getDiscountedTotal(24, qty, 'stikeri')).toBe(subtotal);
      expect(getTieredLineTotal(24, qty, 'stikeri')).toBe(subtotal);
      expect(normalizeOrderAmounts(subtotal, 6)).toMatchObject({ subtotal, total });
    },
  );
  it.each([1, 3, 4])('prints only SKU and final %i-piece quantity, ignoring bin names', qty => {
    expect(skuWithQtyText([{ sku: 'stikeri', quantity: qty }], { stikeri: '0028' })).toBe(`stikeri - ${qty} ცალი`);
  });
  it('merges paid and free rows into one final four-piece label without gift notes', () => {
    expect(skuWithQtyText([{ sku: 'stikeri', quantity: 3 }, { sku: 'stikeri', quantity: 1, is_gift: true }], {})).toBe('stikeri - 4 ცალი');
  });
});
