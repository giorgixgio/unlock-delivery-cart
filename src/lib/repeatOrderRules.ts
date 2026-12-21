/** Pure mirror of the DB rule in `storefront_find_repeat_order` (the database decides;
 *  this exists so the rule is testable and readable in one place). */
export const REPEAT_WINDOW_DAYS = 30;
const OPEN = ["new", "pending_details", "confirmed", "on_hold", "shipped"];
const DELIVERED_COURIER = ["ჩაბარებული", "ჩაბარდა"];
const CLOSED_COURIER = ["არ ჩაბარდა/დასრულებული", "შეკვეთის გაუქმება", "ფილიალიდან გაცემა", "მიღების გაუქმება", "აღების გაუქმება"];
/** `courier_shipments.derived_state` of the latest outbound parcel; these never block. */
const CLOSED_SHIPMENT = ["FAILED_FINAL", "RETURNED_FAILED", "CANCELLED_EXCLUDED"];

export interface PriorOrder {
  status: string;
  courierStatus?: string | null;
  /** Latest outbound shipment's derived state; absent while the order has not reached the courier. */
  shipmentState?: string | null;
  isReturn?: boolean;
  createdAt: string | number | Date;
  skus: string[];
}

/** SKUs the new order is checked on: paid lines only, so a free gift never decides. */
export function repeatCheckSkus(items: { sku: string; isGift?: boolean }[]): string[] {
  const paid = items.filter((i) => !i.isGift && i.sku).map((i) => i.sku);
  return Array.from(new Set(paid));
}

/** "active" stops the new lead, "delivered" asks first, null lets the order through. */
export function repeatStage(prior: PriorOrder, newSkus: string[], now: number = Date.now()): "active" | "delivered" | null {
  if (newSkus.length === 0 || prior.isReturn) return null;
  const age = now - new Date(prior.createdAt).getTime();
  if (age < 0 || age > REPEAT_WINDOW_DAYS * 86_400_000) return null;
  if (CLOSED_COURIER.includes(prior.courierStatus || "") || CLOSED_SHIPMENT.includes(prior.shipmentState || "")) return null;
  if (!newSkus.every((s) => prior.skus.includes(s))) return null;
  if (prior.status === "delivered" || prior.shipmentState === "DELIVERED" || DELIVERED_COURIER.includes(prior.courierStatus || "")) return "delivered";
  return OPEN.includes(prior.status) ? "active" : null;
}
