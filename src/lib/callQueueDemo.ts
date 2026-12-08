// Local-only onboarding fixtures. IDs deliberately cannot identify real orders.
import type { HistOrder } from "./customerHistory";
import type { CityOption } from "./onwayCities";
export interface QItem { id: string; product_id: string | null; title: string; sku: string; quantity: number; unit_price: number; line_total: number; image_url: string; is_gift?: boolean | null }
export interface QOrder {
  support_hold?: boolean | null; tags?: string[] | null;
  id: string; public_order_number: string; created_at: string; status: string;
  customer_name: string; customer_phone: string; city: string; raw_city: string | null; normalized_city: string | null;
  address_line1: string; address_line2: string | null; raw_address: string | null; normalized_address: string | null;
  notes_customer: string | null; internal_note: string | null; normalization_confidence: number | null; review_required: boolean;
  subtotal: number; shipping_fee: number; discount_total: number; total: number;
  call_attempt_count: number | null; last_call_attempt_at: string | null; is_fulfilled: boolean | null; operator_viewed_at: string | null; operator_review_status: string | null;
  is_return: boolean | null; is_confirmed: boolean | null; auto_confirmed: boolean | null; call_outcome: string | null;
  onway_sent_at: string | null; onway_tracking: string | null; tracking_number: string | null; packed_at: string | null;
  packing_wave_id: string | null; merged_into_order_id: string | null; onway_last_status: string | null; final_cancel_reason: string | null;
  order_items: QItem[];
}

export const DEMO_TOAST = "DEMO — არაფერი შენახულა";
export const canUseQueueDemo = (role: string | null) => role === "admin";
export const DEMO_PRODUCTS = [
  { id: "demo-product-stikeri", sku: "stikeri", title: "მობილურის სტიკერი", price: 24, image: "", available: true },
  { id: "demo-product-dana", sku: "dana", title: "მრავალფუნქციური სამზარეულოს ხელსაწყო", price: 29, image: "", available: true },
  { id: "demo-product-hose", sku: "G888-T4656-0019", title: "გასაშლელი ბაღის შლანგი", price: 24, image: "", available: true },
];
export const DEMO_CITIES: CityOption[] = ["თბილისი", "ბათუმი", "ქუთაისი", "გორი", "რუსთავი", "ზუგდიდი", "ოზურგეთი", "თელავი"].map((name, i) => ({ id: `demo-city-${i}`, name, aliases: [] }));
export const DEMO_SCENARIOS = [
  ["new", "ახალი"], ["phone", "მხოლოდ ტელეფონი"], ["no-answer", "არ პასუხობს ×2"],
  ["callback", "გადასარეკი"], ["delivered", "🟢 ადრე ჩაიბარა"],
  ["out", "🟠 წინა ამანათი გზაშია"], ["picked", "🟠 აღებული"], ["refused", "🔴 კარზე უარი"],
  ["failed", "⚪ ვერ ჩაბარდა (არა უარი)"], ["duplicates", "დუბლიკატები"], ["gift", "🎁 საჩუქარი"],
  ["upsell", "Upsell"], ["confirmed", "უკვე დადასტურებული"], ["shipped", "უკვე გადაეცა კურიერს"],
  ["cancelled", "გაუქმებული"], ["support", "მხარდაჭერაშია (support_hold)"], ["replacement", "შეცვლა 🔁"], ["search", "Demo search"],
] as const;
export type DemoScenario = typeof DEMO_SCENARIOS[number][0];
export function demoItem(index = 0, id = "demo-item-1"): QItem {
  const p = DEMO_PRODUCTS[index] ?? DEMO_PRODUCTS[0];
  return { id, product_id: p.id, title: p.title, sku: p.sku, quantity: 1, unit_price: p.price, line_total: p.price, image_url: p.image, is_gift: false };
}
export function makeDemoOrder(scenario: DemoScenario, now = Date.now()): QOrder {
  const at = (minutes: number) => new Date(now - minutes * 60000).toISOString();
  const o: QOrder = {
    id: `demo-order-${scenario}`, public_order_number: `DEMO-${scenario}`, created_at: at(12), status: "new",
    customer_name: "ნინო გელაშვილი", customer_phone: "555000000", city: "თბილისი", raw_city: "თბილისი", normalized_city: "თბილისი",
    address_line1: "საბურთალო, პეკინის გამზირი 24, ბინა 12", address_line2: "მეორე სადარბაზო, მე-3 სართული",
    raw_address: null, normalized_address: null, notes_customer: null, internal_note: null, normalization_confidence: 1, review_required: true,
    subtotal: 24, shipping_fee: 6, discount_total: 0, total: 30, call_attempt_count: 0, last_call_attempt_at: null,
    is_fulfilled: false, operator_viewed_at: null, operator_review_status: null, is_return: false, is_confirmed: false,
    auto_confirmed: false, call_outcome: null, onway_sent_at: null, onway_tracking: null, tracking_number: null,
    packed_at: null, packing_wave_id: null, merged_into_order_id: null, onway_last_status: null, final_cancel_reason: null,
    support_hold: false, tags: [], order_items: [demoItem()],
  };
  if (scenario === "phone") Object.assign(o, { status: "pending_details", customer_name: "", city: "", raw_city: null, normalized_city: null, address_line1: "", address_line2: null });
  if (scenario === "no-answer") Object.assign(o, { call_attempt_count: 2, last_call_attempt_at: at(120), call_outcome: "no_answer" });
  if (scenario === "callback") Object.assign(o, { call_attempt_count: 1, last_call_attempt_at: at(60), call_outcome: "callback", internal_note: "კლიენტმა საღამოს გადარეკვა ითხოვა." });
  if (scenario === "gift") o.order_items.push({ ...demoItem(1, "demo-gift"), title: "მობილურის სტიკერი (საჩუქარი)", sku: "demo-gift-sticker", quantity: 1, unit_price: 0, line_total: 0, is_gift: true });
  if (scenario === "confirmed") Object.assign(o, { status: "confirmed", is_confirmed: true, review_required: false });
  if (scenario === "shipped") Object.assign(o, { status: "shipped", is_fulfilled: true, onway_sent_at: at(60), onway_last_status: "აღებული" });
  if (scenario === "cancelled") Object.assign(o, { status: "canceled", call_outcome: "cancelled", final_cancel_reason: "customer_refused" });
  if (scenario === "support") o.support_hold = true;
  return o;
}
export function demoHistory(scenario: DemoScenario, now = Date.now()): HistOrder[] {
  const prev = (n: number, status = "new", courier: string | null = null, ds: string | null = null): HistOrder => ({
    id: `demo-history-${scenario}-${n}`, public_order_number: `DEMO-${900 - n}`, created_at: new Date(now - (status === "new" ? n * 15 : n * 1440) * 60000).toISOString(),
    status, total: 30, call_attempt_count: 1, match_type: "phone", onway_sent_at: courier ? new Date(now - 86400000).toISOString() : null,
    onway_last_status: courier, order_items: [demoItem()], shipment: courier ? { status: courier, derived_state: ds, at: new Date(now - 3600000).toISOString(), source: "demo" } : null, failures: [],
  });
  if (scenario === "delivered") return [prev(1, "delivered", "ჩაბარებული", "DELIVERED"), prev(2, "delivered", "ჩაბარებული", "DELIVERED")];
  if (scenario === "out" || scenario === "picked") return [prev(1, "shipped", scenario === "out" ? "გატანილი ჩასაბარებლად" : "აღებული", "IN_PROGRESS")];
  if (scenario === "refused" || scenario === "failed") {
    const p = prev(1, "returned", "ვერ ჩაბარდა", "FAILED_FINAL");
    p.failures = [{ at: new Date(now - 3600000).toISOString(), status: "ვერ ჩაბარდა", code: scenario === "refused" ? "1" : "3", comment: null, ai_reason: null }];
    return [p];
  }
  if (scenario === "duplicates") return [prev(1), prev(2), prev(3)];
  if (scenario === "replacement") return [prev(1, "delivered", "ჩაბარებული", "DELIVERED"), { ...prev(2, "shipped", "აღებული", "IN_PROGRESS"), is_replacement: true, replacement_for: "DEMO-899" }];
  return [];
}
export function demoSearchOrders(now = Date.now()): QOrder[] {
  return [
    { ...makeDemoOrder("delivered", now), status: "delivered", is_fulfilled: true, onway_last_status: "ჩაბარებული" },
    makeDemoOrder("shipped", now),
    { ...makeDemoOrder("out", now), status: "shipped", is_fulfilled: true, onway_last_status: "გზაშია" },
    { ...makeDemoOrder("failed", now), status: "returned", is_fulfilled: true, onway_last_status: "ვერ ჩაბარდა" },
    makeDemoOrder("cancelled", now), makeDemoOrder("confirmed", now), makeDemoOrder("new", now),
    { ...makeDemoOrder("replacement", now), tags: ["replacement"], is_return: true },
  ].map((o, i) => ({ ...o, created_at: new Date(now - i * 3600000).toISOString() }));
}
