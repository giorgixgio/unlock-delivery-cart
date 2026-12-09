import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  productPrice: vi.fn(),
  itemUpdate: vi.fn(),
  itemUpdateEq: vi.fn(),
  itemSelectEq: vi.fn(),
  orderSelectSingle: vi.fn(),
  orderUpdate: vi.fn(),
  orderUpdateEq: vi.fn(),
  eventInsert: vi.fn(),
  logSystemEvent: vi.fn(),
  toast: vi.fn(),
  onApplied: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "products") return { select: () => ({ eq: () => ({ limit: () => ({ maybeSingle: mocks.productPrice }) }) }) };
      if (table === "order_items") return {
        update: (payload: unknown) => { mocks.itemUpdate(payload); return { eq: mocks.itemUpdateEq }; },
        select: () => ({ eq: mocks.itemSelectEq }),
      };
      if (table === "orders") return {
        select: () => ({ eq: () => ({ single: mocks.orderSelectSingle }) }),
        update: (payload: unknown) => { mocks.orderUpdate(payload); return { eq: mocks.orderUpdateEq }; },
      };
      if (table === "order_events") return { insert: mocks.eventInsert };
      throw new Error(`Unexpected table: ${table}`);
    },
  },
}));
vi.mock("@/lib/systemEventService", () => ({ logSystemEvent: mocks.logSystemEvent }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

import LandingQtyDiscountActions from "@/components/admin/LandingQtyDiscountActions";

const WOOD_DISC = "G888-T4656-0012_4";
let selectedLineTotal = 0;

function renderActions(quantity = 3, lineTotal = 29, sku = WOOD_DISC) {
  return render(
    <LandingQtyDiscountActions
      orderId="order-1"
      actor="operator@example.com"
      items={[{ id: "item-1", sku, title: "ხის დისკი", quantity, unit_price: lineTotal / quantity, line_total: lineTotal }]}
      onApplied={mocks.onApplied}
    />,
  );
}

async function choosePack(qty: number, expectedTotal: number, expectedUnit: number) {
  selectedLineTotal = expectedTotal;
  const button = await screen.findByRole("button", { name: new RegExp(`${qty} ცალი.*${expectedTotal}\\.00 ₾`) });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(mocks.orderUpdateEq).toHaveBeenCalledWith("id", "order-1"));
  expect(mocks.itemUpdate).toHaveBeenCalledWith({ quantity: qty, unit_price: expectedUnit, line_total: expectedTotal });
  expect(mocks.orderUpdate).toHaveBeenCalledWith({ subtotal: expectedTotal, total: expectedTotal + 6 });
  expect(mocks.productPrice).toHaveBeenCalled();
  expect(mocks.onApplied).toHaveBeenCalled();
}

beforeEach(() => {
  mocks.productPrice.mockResolvedValue({ data: { price: 24 }, error: null });
  mocks.itemUpdateEq.mockResolvedValue({ error: null });
  mocks.itemSelectEq.mockImplementation(() => Promise.resolve({ data: [{ line_total: selectedLineTotal }] }));
  mocks.orderSelectSingle.mockResolvedValue({ data: { shipping_fee: 6, discount_total: 0 } });
  mocks.orderUpdateEq.mockResolvedValue({ error: null });
  mocks.eventInsert.mockResolvedValue({ error: null });
  mocks.logSystemEvent.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  selectedLineTotal = 0;
});

describe("Call Queue landing quantity offers", () => {
  it("shows the wood-disc 3/6/9 packs at 29/49/65 GEL, not generic 1/2/3 buttons", async () => {
    renderActions();
    for (const [qty, total] of [[3, 29], [6, 49], [9, 65]]) {
      expect(await screen.findByRole("button", { name: new RegExp(`${qty} ცალი.*${total}\\.00 ₾`) })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: /^1 ცალი/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^2 ცალი/ })).toBeNull();
    expect(await screen.findByText(/საბაზო ფასი: 24\.00 ₾/)).toBeInTheDocument();
  });

  it("saves the 3-disc pack at 29 GEL and 35 GEL with delivery", async () => {
    renderActions(6, 49);
    await choosePack(3, 29, 9.67);
  });

  it("saves the 6-disc pack at 49 GEL and 55 GEL with delivery", async () => {
    renderActions();
    await choosePack(6, 49, 8.17);
  });

  it("saves the 9-disc pack at 65 GEL and 71 GEL with delivery", async () => {
    renderActions();
    await choosePack(9, 65, 7.22);
  });
});

 describe("Stikeri operator offers", () => {
  it("saves the second tier as 3 pieces and 37 GEL revenue", async () => {
    renderActions(1, 24, "stikeri");
    await choosePack(3, 37, 12.33);
  });
  it("saves the third tier as 4 pieces and 47 GEL revenue", async () => {
    renderActions(1, 24, "stikeri");
    await choosePack(4, 47, 11.75);
  });
});
