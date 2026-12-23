import { describe, expect, it } from "vitest";
import { PRICE_TESTS, applyPriceArm, pickPriceArm, tierBasePrice, withPriceTest } from "./priceTests";
import { getDiscountedTotal } from "./landingDiscounts";

const dana = { id: "p", sku: "dana", price: 29 } as any;

describe("dana price test", () => {
  it.each(["test", "control"])("uses the admin price even with a saved and forced %s arm", (arm) => {
    window.localStorage.setItem("price_test_dana", arm);
    document.cookie = `price_test_dana=${arm}; path=/`;
    window.history.replaceState({}, "", `/?price_test=${arm}`);
    try {
      for (const price of [29, 35]) {
        const product = { ...dana, price };
        expect(withPriceTest(product)).toBe(product);
        expect(withPriceTest(product).priceTestTag).toBeUndefined();
      }
    } finally {
      window.localStorage.removeItem("price_test_dana");
      document.cookie = "price_test_dana=; path=/; max-age=0";
      window.history.replaceState({}, "", "/");
    }
  });

  it("shows 19 GEL to the test arm and 29 GEL to the control arm", () => {
    const t = PRICE_TESTS.dana;
    expect(applyPriceArm(dana, t, "test").price).toBe(19);
    expect(applyPriceArm(dana, t, "test").priceTestTag).toBe("price_test:dana_19");
    expect(applyPriceArm(dana, t, "control").price).toBe(29);
    expect(applyPriceArm(dana, t, "control").priceTestTag).toBe("price_test:dana_29");
  });

  it("splits visitors by the configured share", () => {
    expect(pickPriceArm(0.49, 0.5)).toBe("test");
    expect(pickPriceArm(0.5, 0.5)).toBe("control");
  });

  it("keeps the price the customer saw when staff change the quantity", () => {
    for (const q of [1, 2, 3]) {
      expect(tierBasePrice("dana", 29, q, getDiscountedTotal(19, q, "dana"))).toBe(19);
      expect(tierBasePrice("dana", 29, q, getDiscountedTotal(29, q, "dana"))).toBe(29);
    }
    expect(tierBasePrice("stikeri", 24, 1, 19)).toBe(24);
  });
});
