import { describe, expect, it } from "vitest";
import { buildFreeGiftItems, getFreeGiftOffer, isDanaGiftReady, isGiftPairSkuSet } from "@/lib/freeGiftOffers";
import type { Product } from '@/lib/constants';

describe('dana unconditional gift', () => {
  it('resolves bin 0012_1 to the bottle cutter SKU for dana only', () => {
    expect(getFreeGiftOffer('dana')?.giftSku).toBe('G888-T4656-0012');
    expect(getFreeGiftOffer('testdana')).toBeNull();
  });
  it('adds one real zero-price gift without scratch or phone state', () => {
    const gift = { id: '10068765442343', sku: 'G888-T4656-0012', price: 24, binLocation: '0012_1' } as Product;
    expect(buildFreeGiftItems(gift)).toEqual([{ product: { ...gift, price: 0 }, quantity: 1, isGift: true }]);
    expect(gift.price).toBe(24);
    expect(buildFreeGiftItems(null)).toEqual([]);
  });
  it('does not let early checkout omit danas promised bottle cutter', () => {
    expect(isDanaGiftReady('dana', null)).toBe(false);
    expect(isDanaGiftReady('dana', { sku: 'other' } as Product)).toBe(false);
    expect(isDanaGiftReady('dana', { sku: 'G888-T4656-0012' } as Product)).toBe(true);
    expect(isDanaGiftReady('testdana', null)).toBe(true);
  });
});

describe("SKU 0017 gift", () => {
  it("gives testtaro the testwebo tape with a standard value of 19 GEL", () => {
    expect(getFreeGiftOffer("testtaro")?.giftSku).toBe("testwebo");
    expect(getFreeGiftOffer("testtaro")?.valueGel).toBe(19);
    expect(getFreeGiftOffer("testwebo")).toBeNull();
  });
  it("attaches warehouse SKU 17GIFT only to the 0017 base product", () => {
    expect(getFreeGiftOffer("G888-T4656-0017")?.giftSku).toBe("17GIFT");
    expect(getFreeGiftOffer("17GIFT")).toBeNull();
    expect(getFreeGiftOffer("G888-T4656-0016")).toBeNull();
  });

  it("keeps the base and gift together in the single picking lane", () => {
    expect(isGiftPairSkuSet(["G888-T4656-0017", "17GIFT"])).toBe(true);
    expect(isGiftPairSkuSet(["G888-T4656-0017", "17GIFT", "5"])).toBe(false);
  });

  it("gives SKU 136 the testfiber cloth with a standard value of 19 GEL", () => {
    expect(getFreeGiftOffer("136")?.giftSku).toBe("testfiber");
    expect(getFreeGiftOffer("136")?.valueGel).toBe(19);
    expect(getFreeGiftOffer("testfiber")).toBeNull();
    expect(isGiftPairSkuSet(["136", "testfiber"])).toBe(true);
  });

  it("gives testpets the testpetgift ball with a standard value of 19 GEL", () => {
    expect(getFreeGiftOffer("testpets")?.giftSku).toBe("testpetgift");
    expect(getFreeGiftOffer("testpets")?.valueGel).toBe(19);
    expect(getFreeGiftOffer("testpetgift")).toBeNull();
    expect(isGiftPairSkuSet(["testpets", "testpetgift"])).toBe(true);
  });
});
import { skuWithQtyText } from "../../supabase/functions/_shared/courierLabel";
describe("002 sticker gift", () => {
  it("gives stikeri free with 002", () => expect(getFreeGiftOffer("002")?.giftSku).toBe("stikeri"));
  it("prints +stikeri on courier labels", () =>
    expect(skuWithQtyText([{ sku: "002", quantity: 1 }, { sku: "stikeri", quantity: 1 }], { "002": "A1" })).toBe("A1 - 1, +stikeri"));
});
