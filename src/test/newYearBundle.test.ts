import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/constants";
import {
  buildNewYearBundleOrderItems,
  isCourierSingleLaneSkuSet,
  isNewYearBundleSkuSet,
  newYearBundleCatalogTotal,
  newYearBundleDisplayRemaining,
  newYearBundleRemaining,
  resolveNewYearBundleProducts,
} from "@/lib/newYearBundle";
import { skuWithQtyText } from "../../supabase/functions/_shared/courierLabel";

function product(sku: string, price: number): Product {
  return {
    id: `id-${sku}`, title: `Title ${sku}`, price, compareAtPrice: null,
    image: `/${sku}.webp`, images: [], category: "", categories: [], tags: [], sku,
    available: true, isVerified: true, isPriorityImpulse: false, description: "", vendor: "", handle: `normal-${sku}`, warehouse: "B",
  };
}

const catalog = [product("dana", 29), product("G888-T4656-0012_4", 24), product("stikeri", 24)];

describe("New Year three-product bundle", () => {
  it("builds one paid Dana line and two real zero-price gift lines totaling 29 GEL", () => {
    const items = buildNewYearBundleOrderItems(catalog);
    expect(items).toHaveLength(3);
    expect(items.map((item) => ({ sku: item.product.sku, quantity: item.quantity, price: item.product.price, gift: item.isGift }))).toEqual([
      { sku: "dana", quantity: 1, price: 29, gift: false },
      { sku: "G888-T4656-0012_4", quantity: 1, price: 0, gift: true },
      { sku: "stikeri", quantity: 1, price: 0, gift: true },
    ]);
    expect(items.reduce((sum, item) => sum + (item.isGift ? 0 : item.product.price * item.quantity), 0)).toBe(29);
    expect(catalog.map((item) => item.price)).toEqual([29, 24, 24]);
  });

  it("computes the separate total from live catalog prices", () => {
    expect(newYearBundleCatalogTotal(catalog)).toBe(77);
    const changed = [product("dana", 31), ...catalog.slice(1)];
    expect(newYearBundleCatalogTotal(changed)).toBe(79);
    expect(resolveNewYearBundleProducts(catalog.slice(0, 2))).toBeNull();
  });

  it.each([
    [0, 107], [1, 106], [106, 1], [107, 0], [108, 0],
  ])("computes 107 minus non-cancelled orders: %i orders leaves %i", (orders, remaining) => {
    expect(newYearBundleRemaining(orders)).toBe(remaining);
  });

  it("starts the customer-facing counter at 77 without changing the real 107-order cap", () => {
    expect(newYearBundleDisplayRemaining(0)).toBe(77);
    expect(newYearBundleDisplayRemaining(1)).toBe(76);
    expect(newYearBundleDisplayRemaining(76)).toBe(1);
    expect(newYearBundleDisplayRemaining(77)).toBe(0);
    expect(newYearBundleRemaining(77)).toBe(30);
    expect(newYearBundleRemaining(107)).toBe(0);
  });

  it("keeps only the exact bundle trio in the single courier lane", () => {
    const skus = catalog.map((item) => item.sku);
    expect(isNewYearBundleSkuSet(skus)).toBe(true);
    expect(isCourierSingleLaneSkuSet(skus)).toBe(true);
    expect(isCourierSingleLaneSkuSet([...skus, "other"])).toBe(false);
    expect(isCourierSingleLaneSkuSet(["dana", "stikeri"])).toBe(true);
  });

  it("prints all three actual quantities without gift arithmetic", () => {
    const label = skuWithQtyText(buildNewYearBundleOrderItems(catalog).map((item) => ({
      sku: item.product.sku, quantity: item.quantity, is_gift: item.isGift,
    })), { dana: "DANA", "G888-T4656-0012_4": "0012_4" });
    expect(label).toBe("DANA - 1, 0012_4 - დისკი 1 ცალი, stikeri - 1 ცალი");
  });
});
