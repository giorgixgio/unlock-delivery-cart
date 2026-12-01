import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OnwayApiSendModal from "@/components/admin/OnwayApiSendModal";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/admin/NewVersionBanner", () => ({ useDeployBusy: vi.fn() }));
vi.mock("@/lib/onwayCities", () => ({ loadOnwayCities: vi.fn() }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); invoke.mockReset(); });

describe("Onway interrupted upload", () => {
  it("continues the same batch and original selection after two successful chunks and a failed request", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const original = Array.from({ length: 75 }, (_, i) => ({
      order_id: `order-${i}`, order_number: `${134000 + i}`, tag: `S-${String(i + 1).padStart(4, "0")}`,
      missing: [], held: [], payload: {},
    }));
    let sends = 0;
    let previews = 0;
    const bodies: any[] = [];
    invoke.mockImplementation(async (_name, { body }) => {
      if (body.dry_run) {
        previews++;
        // New leads and regenerated tags must not leak into the resumed selection.
        const orders = previews === 1 ? original : [
          ...original.slice(50).map(o => ({ ...o, tag: "S-9999" })),
          { ...original[0], order_id: "new-lead" },
        ];
        return { data: { count: orders.length, ready_count: orders.length, orders, skipped_already_sent: [] }, error: null };
      }
      bodies.push(body);
      sends++;
      if (sends === 3) return { data: null, error: new Error("Request interrupted") };
      return { data: {
        batch_id: "original-batch", sent_count: 25, fulfilled_count: 25, attempted_count: 25,
        failed_count: 0, results: body.order_ids.map((order_id: string) => ({ order_id, order_number: order_id, ok: true })),
      }, error: null };
    });
    render(<OnwayApiSendModal open onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Send 75 to Onway" }));
    const resume = await screen.findByRole("button", { name: "Continue sending the rest (25)" });
    fireEvent.click(resume);
    await waitFor(() => expect(sends).toBe(4));
    expect(bodies[3]).toMatchObject({
      batch_id: "original-batch", order_ids: original.slice(50).map(o => o.order_id),
      chunk: { final: true, prior: { attempted: 50, sent: 50, failed: 0 } },
    });
    expect(bodies[3].tags["order-50"]).toBe("S-0051");
    expect(bodies[3].order_ids).not.toContain("new-lead");
    await waitFor(() => expect(screen.queryByRole("button", { name: /Continue sending the rest/ })).toBeNull());
  });
});