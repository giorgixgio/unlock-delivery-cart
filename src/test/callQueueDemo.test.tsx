import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { canUseQueueDemo, demoHistory, makeDemoOrder, demoSearchOrders } from "@/lib/callQueueDemo";
import { historyBadge, reasonOf, stageOf } from "@/lib/customerHistory";

const mocks = vi.hoisted(() => ({ role: "admin" as string | null, db: vi.fn(() => { throw new Error("Demo called the database"); }), toast: vi.fn(), queue: vi.fn(() => { throw new Error("Demo called queue service"); }), call: vi.fn(), session: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.db, rpc: mocks.db, functions: { invoke: mocks.db } } }));
vi.mock("@/contexts/AdminAuthContext", () => ({ useAdminAuth: () => ({ role: mocks.role, user: { email: "demo@example.com", id: "demo-admin" } }) }));
vi.mock("@/contexts/StoreContext", () => ({ useStore: () => ({ activeStore: "B" }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }), toast: mocks.toast }));
vi.mock("@/hooks/useCallQueueAccess", () => ({ useCallQueueAccess: () => ({ settings: null, allowed: false, loaded: true }) }));
vi.mock("@/lib/callSyncService", () => ({ startCallSync: mocks.call }));
vi.mock("@/lib/operatorSession", () => ({ startSession: mocks.session, endSession: mocks.session, markAction: mocks.session, currentSessionId: () => null }));
vi.mock("@/lib/callQueueService", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/callQueueService")>(), queueNext: mocks.queue, queueRelease: mocks.queue, queueAssign: mocks.queue, queueReleaseView: mocks.queue, queueAutoEndShifts: mocks.queue }));
vi.mock("@/components/admin/NewVersionBanner", () => ({ useDeployBusy: vi.fn() }));
import { trackFunnel } from "@/lib/funnelTracker";
import { QueueTab } from "@/pages/admin/AdminCallQueue";

function startDemo() {
  render(<MemoryRouter><QueueTab liveAllowed={false} /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "🎬 Demo" }));
}
const scenario = (name: string) => fireEvent.click(within(screen.getByLabelText("Demo scenarios")).getByRole("button", { name }));
const outcomeButton = (name: RegExp) => within(document.querySelector("aside") as HTMLElement).getByRole("button", { name });
const action = (name: RegExp) => fireEvent.click(screen.getAllByRole("button", { name }).find(b => !b.closest(".lg\\:hidden")) ?? screen.getAllByRole("button", { name })[0]);
afterEach(() => { cleanup(); mocks.role = "admin"; vi.clearAllMocks(); });

describe("Call Queue demo role and fixtures", () => {
  it("allows only exact admin role, never operator or manager", () => {
    expect(canUseQueueDemo("admin")).toBe(true);
    for (const role of ["operator", "warehouse", "manager", "accountant", null]) expect(canUseQueueDemo(role)).toBe(false);
  });
  it("provides 2 no-answer attempts exactly two hours ago", () => {
    const now = Date.parse("2026-12-08T18:00:00Z"); const o = makeDemoOrder("no-answer", now);
    expect(o.call_attempt_count).toBe(2); expect(o.last_call_attempt_at).toBe("2026-12-08T16:00:00.000Z");
  });
  it("uses real history rules for delivered, in-transit and refusal variants", () => {
    expect(demoHistory("delivered")).toHaveLength(2);
    expect(historyBadge(demoHistory("delivered"))?.kind).toBe("delivered");
    expect(stageOf(demoHistory("out")[0])).toBe("out_for_delivery");
    expect(stageOf(demoHistory("picked")[0])).toBe("picked_up");
    expect(reasonOf(demoHistory("refused")[0].failures[0])).toBe("refused");
    expect(reasonOf(demoHistory("failed")[0].failures[0])).toBe("no_answer");
    expect(historyBadge(demoHistory("failed"))?.kind).toBe("failed_not_refusal");
    expect(demoHistory("duplicates")).toHaveLength(3);
    expect(demoSearchOrders()).toHaveLength(8);
  });
  it("does not offer demo to an operator", () => {
    mocks.role = "operator"; render(<MemoryRouter><QueueTab liveAllowed={false} /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: "🎬 Demo" })).toBeNull();
  });
});

describe("demo action isolation without a shift", () => {
  it("keeps phone-only confirmation local and blocks an empty address", () => {
    startDemo(); trackFunnel("form_open", { flow: "cart" }); scenario("მხოლოდ ტელეფონი"); action(/დადასტურდა/);
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "მიუთითეთ მისამართი", variant: "destructive" }));
    expect(screen.getByText(/DEMO-phone/)).toBeInTheDocument();
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it("preserves normal disabled outcomes for confirmed, shipped, cancelled and support-held scenarios", () => {
    startDemo();
    scenario("უკვე დადასტურებული"); expect(screen.getAllByRole("button", { name: /დადასტურდა/ })[0]).toBeDisabled();
    scenario("უკვე გადაეცა კურიერს"); for (const name of [/დადასტურდა/, /არ პასუხობს/, /გადასარეკია/, /გაუქმდა/]) expect(outcomeButton(name)).toBeDisabled();
    scenario("გაუქმებული"); expect(outcomeButton(/არ პასუხობს/)).toBeDisabled(); expect(screen.getAllByRole("button", { name: /დადასტურდა/ })[0]).toBeEnabled();
    scenario("მხარდაჭერაშია (support_hold)"); expect(screen.getAllByRole("button", { name: /დადასტურდა/ })[0]).toBeDisabled();
    expect(mocks.db).not.toHaveBeenCalled();
  }, 15000);

  it("never queries or writes for scenarios, search, call, edits, outcomes, issue, history merge/cancel and replacement", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    startDemo();
    action(/^Call /); expect(mocks.call).not.toHaveBeenCalled();
    action(/2 ცალი/); expect(screen.getAllByText("39.0 ₾").length).toBeGreaterThan(0);
    action(/3 ცალი/);
    const plus = screen.getAllByRole("button").find(b => b.querySelector(".lucide-plus") && b.classList.contains("w-7"));
    if (!plus) throw new Error("Missing quantity plus"); fireEvent.click(plus);
    const minus = screen.getAllByRole("button").find(b => b.querySelector(".lucide-minus"));
    if (!minus) throw new Error("Missing quantity minus"); fireEvent.click(minus);
    action(/პროდუქტის დამატება/); fireEvent.change(screen.getByPlaceholderText("ძებნა SKU, სახელი ან ID…"), { target: { value: "dana" } });
    await waitFor(() => expect(screen.getByText(/მრავალფუნქციური სამზარეულოს ხელსაწყო/)).toBeInTheDocument());
    fireEvent.click(screen.getByText(/მრავალფუნქციური სამზარეულოს ხელსაწყო/));
    action(/დადასტურდა/); action(/Undo last/);
    scenario("ახალი"); action(/არ პასუხობს/); action(/Undo last/);
    action(/გადასარეკია/); action(/2 საათში/); action(/Undo last/);
    action(/გაუქმდა/); action(/კლიენტმა უარი/); action(/გაუქმება დადასტურება/); action(/Undo last/);
    action(/⚑ Issue/); action(/სხვა/); action(/^გადაცემა$/);
    scenario("დუბლიკატები"); fireEvent.click(screen.getByRole("button", { name: /წინა შეკვეთები/ }));
    fireEvent.click(screen.getAllByLabelText("Merge with current")[0]); action(/Merge 2 Orders/);
    fireEvent.click(screen.getByRole("button", { name: /ყველა წინა გააუქმე/ }));
    scenario("🟢 ადრე ჩაიბარა"); action(/Make Replacement/);
    fireEvent.click(screen.getAllByRole("button", { name: /DEMO-899/ }).at(-1) as HTMLElement);
    action(/დაზიანებული/); const beforeReplacement = mocks.toast.mock.calls.length; action(/შეცვლის შექმნა/);
    expect(mocks.toast.mock.calls.length).toBeGreaterThan(beforeReplacement);
    expect(screen.queryByText("შეცვლის გაგზავნა / Make Replacement")).toBeNull();
    scenario("Demo search"); fireEvent.click(screen.getByLabelText("Open order DEMO-new")); action(/^Call /);
    fireEvent.submit(screen.getByLabelText("Search by phone").closest("form") as HTMLFormElement);
    expect(mocks.db).not.toHaveBeenCalled(); expect(mocks.queue).not.toHaveBeenCalled(); expect(mocks.session).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith({ title: "DEMO — არაფერი შენახულა" });
  }, 60000);
});
