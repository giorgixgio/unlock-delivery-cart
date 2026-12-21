import { describe, expect, it } from "vitest";
import { repeatCheckSkus, repeatStage } from "@/lib/repeatOrderRules";

const now = new Date("2026-12-21T12:00:00Z").getTime();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
const prior = (p: Partial<Parameters<typeof repeatStage>[0]>) => ({ status: "shipped", createdAt: daysAgo(8), skus: ["dana"], ...p });

describe("repeat order rule", () => {
  it("stops a new lead while the same product is still on its way", () => {
    expect(repeatStage(prior({}), ["dana"], now)).toBe("active");
    expect(repeatStage(prior({ status: "pending_details", createdAt: daysAgo(0.2) }), ["dana"], now)).toBe("active");
  });
  it("asks first when the same product was already delivered", () => {
    expect(repeatStage(prior({ courierStatus: "ჩაბარებული" }), ["dana"], now)).toBe("delivered");
    expect(repeatStage(prior({ status: "delivered" }), ["dana"], now)).toBe("delivered");
    expect(repeatStage(prior({ courierStatus: "ჩაბარდა" }), ["dana"], now)).toBe("delivered");
    expect(repeatStage(prior({ shipmentState: "DELIVERED" }), ["dana"], now)).toBe("delivered");
  });
  it("lets cancelled, merged, returned and failed-delivery customers order again", () => {
    for (const status of ["canceled", "merged", "archived"]) expect(repeatStage(prior({ status }), ["dana"], now)).toBeNull();
    expect(repeatStage(prior({ courierStatus: "არ ჩაბარდა/დასრულებული" }), ["dana"], now)).toBeNull();
    expect(repeatStage(prior({ isReturn: true }), ["dana"], now)).toBeNull();
    for (const shipmentState of ["FAILED_FINAL", "RETURNED_FAILED", "CANCELLED_EXCLUDED"]) expect(repeatStage(prior({ shipmentState }), ["dana"], now)).toBeNull();
    for (const courierStatus of ["ფილიალიდან გაცემა", "მიღების გაუქმება", "აღების გაუქმება"]) expect(repeatStage(prior({ courierStatus }), ["dana"], now)).toBeNull();
    expect(repeatStage(prior({ shipmentState: "IN_PROGRESS" }), ["dana"], now)).toBe("active");
    expect(repeatStage(prior({ shipmentState: "FAILED_ATTEMPT" }), ["dana"], now)).toBe("active");
  });
  it("ignores orders older than 30 days", () => {
    expect(repeatStage(prior({ createdAt: daysAgo(29) }), ["dana"], now)).toBe("active");
    expect(repeatStage(prior({ createdAt: daysAgo(31) }), ["dana"], now)).toBeNull();
  });
  it("treats a different product or a bigger bundle as a new order", () => {
    expect(repeatStage(prior({}), ["stikeri"], now)).toBeNull();
    expect(repeatStage(prior({}), ["dana", "stikeri", "G888-T4656-0012_4"], now)).toBeNull();
    expect(repeatStage(prior({ skus: ["dana", "stikeri", "G888-T4656-0012_4"] }), ["dana"], now)).toBe("active");
  });
  it("checks paid lines only", () => {
    expect(repeatCheckSkus([{ sku: "dana" }, { sku: "0012_1", isGift: true }, { sku: "dana" }])).toEqual(["dana"]);
  });
});
