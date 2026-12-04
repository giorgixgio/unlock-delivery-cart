import { describe, it, expect } from 'vitest';
import { bumpLineTotal } from '@/lib/bumpPricing';
import { DR_LANDINGS, drFor, drVariantForPath, SATORI_PRODUCT_ID } from '@/lib/drLandings';
import { resolveSatoriConfig, satoriBump, satoriImages, satoriVisibleFaq, discountPct, satoriTiers, satoriDemoMedia, satoriDemoLayout, SATORI_DEFAULTS } from '@/lib/satoriKnifeConfig';
import { isTestSku } from '@/lib/testProducts';
import { getDiscountedTotal, getQtyDiscountPct, roundLandingSubtotal } from '@/lib/landingDiscounts';
import { normalizeOrderAmounts } from '@/lib/orderPricing';

describe('SATORI knife landing', () => {
  it('+1 knife bump costs 19₾ and the shown subtotal equals the persisted line', () => {
    const b = satoriBump(resolveSatoriConfig());
    expect(b.fixed_price).toBe(19);
    expect(29 + bumpLineTotal(29, b)).toBe(48);
  });
  it('bump price stays admin-editable', () => {
    expect(bumpLineTotal(29, satoriBump(resolveSatoriConfig({ bump_price: 15 })))).toBe(15);
  });
  it('analytics variant is custom-satori-knife only on its own slug and product', () => {
    expect(drFor('satori-knife', SATORI_PRODUCT_ID)?.variant).toBe('custom-satori-knife');
    expect(drFor('satori-knife', 'other')).toBeUndefined();
    expect(drVariantForPath('/p/satori-knife')).toBe('custom-satori-knife');
  });
  it('camera registry entry keeps today\'s values', () => {
    const cam = DR_LANDINGS.find(d => d.key === 'camera')!;
    expect([cam.slug, cam.variant, cam.configKey, cam.urgencyKey, cam.sku]).toEqual(['mini-camera', 'custom-mini-camera', 'mini_camera', 'sku_002_urgency_end', '002']);
    expect(drFor('mini-camera', 'anything')).toBeUndefined();
  });
  it('testdana is a test SKU', () => { expect(isTestSku('testdana')).toBe(true); });
  it('hides steel and size FAQ until answered', () => {
    const q = satoriVisibleFaq(resolveSatoriConfig()).map(f => f.question);
    expect(q).not.toContain('რა ფოლადია?'); expect(q).not.toContain('რა ზომისაა?'); expect(q).toContain('როგორ მოვუარო?'); expect(q).toHaveLength(4);
  });
  it('no images → empty list (placeholder), never an empty URL', () => {
    expect(satoriImages(resolveSatoriConfig(), [''])).toEqual([]);
  });
  it('29₾ vs 59₾ shows −51% and tiers use the shared discounts', () => {
    expect(discountPct(29, 59)).toBe(51);
    expect(getDiscountedTotal(29, 2, 'testdana')).toBe(47);
  });
  it('49₾ vs 59₾ chip is computed as −17%', () => { expect(discountPct(49, 59)).toBe(17); });
  it('package totals, per-unit and savings come from price, compare and shared tiers', () => {
    const [one, two, three] = satoriTiers(49, 59, 'testdana');
    expect(one).toMatchObject({ total: 49, saveSingle: 0, saveCompare: 10 });
    expect(two).toMatchObject({ total: 79, unit: 39.5, saveSingle: 19, saveCompare: 39 });
    expect(three.total).toBe(getDiscountedTotal(49, 3, 'testdana'));
  });
  it('no compare price → no compare saving shown', () => { expect(satoriTiers(49, null)[0].saveCompare).toBe(0); });
  it('testdana rounds quantity totals up to 49/79/96 in offers and checkout', () => {
    const tiers = satoriTiers(49, 114, 'testdana');
    expect(tiers.map(t => t.total)).toEqual([49, 79, 96]);
    expect([1, 2, 3].map(qty => getDiscountedTotal(49, qty, 'testdana'))).toEqual([49, 79, 96]);
  });
  it('dana rounds quantity totals up to 29/47/57', () => {
    expect([1, 2, 3].map(qty => getDiscountedTotal(29, qty, 'dana'))).toEqual([29, 47, 57]);
  });
  it('dana checkout preserves 29/47/57 subtotals and adds 6 GEL delivery', () => {
    const amounts = [1, 2, 3].map(qty => normalizeOrderAmounts(
      roundLandingSubtotal(29 * qty * (1 - getQtyDiscountPct(qty, 'dana') / 100), 'dana'), 6));
    expect(amounts.map(a => a.subtotal)).toEqual([29, 47, 57]);
    expect(amounts.map(a => a.total)).toEqual([35, 53, 63]);
  });
  it('testdana checkout preserves rounded offers plus delivery', () => {
    expect([1, 2, 3].map(qty => normalizeOrderAmounts(
      roundLandingSubtotal(49 * qty * (1 - getQtyDiscountPct(qty, 'testdana') / 100), 'testdana'), 6).subtotal))
      .toEqual([49, 79, 96]);
  });
  it('stikeri rounds quantity totals up to 24/39/47', () => {
    expect([1, 2, 3].map(qty => getDiscountedTotal(24, qty, 'stikeri'))).toEqual([24, 39, 47]);
  });
  it('stikeri checkout preserves 24/39/47 subtotals and adds 6 GEL delivery', () => {
    const amounts = [1, 2, 3].map(qty => normalizeOrderAmounts(
      roundLandingSubtotal(24 * qty * (1 - getQtyDiscountPct(qty, 'stikeri') / 100), 'stikeri'), 6));
    expect(amounts.map(a => a.subtotal)).toEqual([24, 39, 47]);
    expect(amounts.map(a => a.total)).toEqual([30, 45, 53]);
  });
  it('other products retain their existing fractional quantity prices', () => {
    expect([1, 2, 3].map(qty => getDiscountedTotal(29, qty, '002'))).toEqual([29, 46.4, 56.55]);
  });
  it('49₾ + 19₾ bump subtotal equals persisted line', () => { expect(49 + bumpLineTotal(49, satoriBump(resolveSatoriConfig()))).toBe(68); });
  it('defaults include the two uploaded demo videos', () => {
    expect(satoriDemoMedia(resolveSatoriConfig())).toHaveLength(2);
    expect(satoriDemoMedia(resolveSatoriConfig({ demo_slots: [{ label: 'ბოსტნეული', url: 'x.mp4' }, { label: 'თევზი', url: '' }] }))).toHaveLength(1);
  });
  it('no hardcoded prices in default copy', () => { expect(JSON.stringify(SATORI_DEFAULTS.comparison)).not.toMatch(/\d+₾/); });
});

describe('satori demo layout', () => {
  it('one filled slot is a single card, two keep the strip, none hides', () => {
    expect(satoriDemoLayout(resolveSatoriConfig({ demo_slots: [] }))).toBe('none');
    expect(satoriDemoLayout(resolveSatoriConfig({ demo_slots: [{ label: 'a', url: 'x.mp4' }, { label: 'b', url: '' }] }))).toBe('single');
    expect(satoriDemoLayout(resolveSatoriConfig({ demo_slots: [{ label: 'a', url: 'x.mp4' }, { label: 'b', url: 'y.webp' }] }))).toBe('strip');
  });
});
