import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/constants";
import {
  buildNewYearBundleOrderItems,
  isCourierSingleLaneSkuSet,
  isNewYearBundleSkuSet,
  newYearBundleCatalogTotal,
  newYearBundleDisplayRemaining,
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

describe("New Year two-product bundle", () => {
  it("builds one paid Dana line and one real zero-price Stikeri gift line totaling 29 GEL", () => {
    const items = buildNewYearBundleOrderItems(catalog);
    expect(items).toHaveLength(2);
    expect(items.map((item) => ({ sku: item.product.sku, quantity: item.quantity, price: item.product.price, gift: item.isGift }))).toEqual([
      { sku: "dana", quantity: 1, price: 29, gift: false },
      { sku: "stikeri", quantity: 1, price: 0, gift: true },
    ]);
    expect(items.reduce((sum, item) => sum + (item.isGift ? 0 : item.product.price * item.quantity), 0)).toBe(29);
    expect(catalog.map((item) => item.price)).toEqual([29, 24, 24]);
  });

  it("resolves without a disc and never adds one to new orders", () => {
    const current = catalog.filter((item) => item.sku !== "G888-T4656-0012_4");
    expect(resolveNewYearBundleProducts(current)?.map((item) => item.sku)).toEqual(["dana", "stikeri"]);
    expect(buildNewYearBundleOrderItems(current).map((item) => item.product.sku)).toEqual(["dana", "stikeri"]);
  });

  it("computes the separate total from live catalog prices", () => {
    expect(newYearBundleCatalogTotal(catalog)).toBe(53);
    const changed = [product("dana", 31), ...catalog.slice(1)];
    expect(newYearBundleCatalogTotal(changed)).toBe(55);
    expect(resolveNewYearBundleProducts(catalog.slice(0, 1))).toBeNull();
  });

  it("shows a frozen 73 and never reports the offer as sold out", () => {
    expect(newYearBundleDisplayRemaining()).toBe(73);
  });

  it("keeps current bundles and historical trios in the single courier lane", () => {
    const skus = ["dana", "stikeri"];
    expect(isNewYearBundleSkuSet(skus)).toBe(true);
    expect(isCourierSingleLaneSkuSet(skus)).toBe(true);
    expect(isCourierSingleLaneSkuSet([...skus, "other"])).toBe(false);
    expect(isNewYearBundleSkuSet(catalog.map((item) => item.sku))).toBe(false);
    expect(isCourierSingleLaneSkuSet(catalog.map((item) => item.sku))).toBe(true);
    expect(isCourierSingleLaneSkuSet(["dana", "stikeri"])).toBe(true);
  });

  it("prints both actual quantities without gift arithmetic", () => {
    const label = skuWithQtyText(buildNewYearBundleOrderItems(catalog).map((item) => ({
      sku: item.product.sku, quantity: item.quantity, is_gift: item.isGift,
    })), { dana: "DANA", "G888-T4656-0012_4": "0012_4" });
    expect(label).toBe("DANA - 1, stikeri - 1 ცალი");
  });
});
