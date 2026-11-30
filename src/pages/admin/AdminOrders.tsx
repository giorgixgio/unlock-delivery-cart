import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { displayedOrderCounts, REVIEW_CATEGORIES, type AdminOrderCounts } from "@/lib/adminOrderCounts";
import { presentationOrderIds } from "@/lib/presentationMode";
import { hasGiftLine, itemSummary } from "@/lib/scratchGift";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, Download, AlertTriangle, Upload, RefreshCw } from "lucide-react";
import RiskBadge from "@/components/admin/RiskBadge";
import FulfillmentBadge from "@/components/admin/FulfillmentBadge";
import OrdersExportModal from "@/components/admin/OrdersExportModal";
import MassFulfillModal from "@/components/admin/MassFulfillModal";
import ManualMergeModal from "@/components/admin/ManualMergeModal";
import BulkActionsBar from "@/components/admin/BulkActionsBar";
import OrderQuickReviewModal, { OUTCOME_LABEL, OUTCOME_BADGE_CLS } from "@/components/admin/OrderQuickReviewModal";
import CallButton from "@/components/admin/CallButton";
import CustomerRequestsPanel from "@/components/admin/CustomerRequestsPanel";
import DeliveryProblemsPanel from "@/components/admin/DeliveryProblemsPanel";
import OnwayReviewPanel, { useOnwayReview } from "@/components/admin/OnwayReviewPanel";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { useViewModifier } from "@/hooks/useViewModifier";
import { normalizePhone } from "@/lib/phoneUtils";
import ToggleStore from "@/components/admin/ToggleStore";
import { useStore } from "@/contexts/StoreContext";
import { filterOrdersForStore } from "@/lib/adminStoreFilter";
import { useCallQueueAccess } from "@/hooks/useCallQueueAccess";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import OrderViewOnly from "@/components/admin/OrderViewOnly";

type Tab = "review" | "ready" | "fulfilled" | "returns" | "merged" | "canceled" | "all";

const DATE_FILTERS = [
  { label: "All", value: "all" },
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 7 days", value: "7days" },
];

const statusColor: Record<string, string> = {
  new: "bg-blue-100 text-blue-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  packed: "bg-amber-100 text-amber-800",
  shipped: "bg-purple-100 text-purple-800",
  delivered: "bg-green-100 text-green-800",
  canceled: "bg-red-100 text-red-800",
  returned: "bg-gray-100 text-gray-800",
  on_hold: "bg-orange-100 text-orange-800",
  merged: "bg-slate-100 text-slate-500",
  pending_bump: "bg-yellow-100 text-yellow-800",
};

function getDateRange(filter: string) {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (filter === "today") return { from: startOfDay.toISOString() };
  if (filter === "yesterday") {
    const y = new Date(startOfDay);
    y.setDate(y.getDate() - 1);
    return { from: y.toISOString(), to: startOfDay.toISOString() };
  }
  if (filter === "7days") {
    const d = new Date(startOfDay);
    d.setDate(d.getDate() - 7);
    return { from: d.toISOString() };
  }
  return {};
}

interface OrderRow {
  id: string;
  public_order_number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  city: string;
  region: string;
  total: number;
  status: string;
  assigned_to: string | null;
  tracking_number: string | null;
  is_confirmed: boolean;
  is_tbilisi: boolean;
  is_fulfilled: boolean;
  risk_score: number;
  risk_level: string;
  risk_reasons: string[];
  review_required: boolean;
  auto_confirmed: boolean;
  tags: string[];
  internal_note: string | null;
  operator_viewed_at: string | null;
  operator_review_status: string | null;
  call_outcome: string | null;
  call_attempt_count: number | null;
  next_call_after: string | null;
  final_cancel_reason: string | null;
  order_items: { image_url: string; quantity: number; sku?: string; title?: string; is_gift?: boolean | null }[];
  /** Number of total orders from this customer (set by grouping) */
  _customerOrderCount?: number;
}

/** Group orders by normalized phone, keeping only the latest per customer */
function groupOrdersByPhone(orders: OrderRow[]): OrderRow[] {
  const phoneMap = new Map<string, OrderRow[]>();

  for (const order of orders) {
    const key = normalizePhone(order.customer_phone);
    if (!phoneMap.has(key)) {
      phoneMap.set(key, []);
    }
    phoneMap.get(key)?.push(order);
  }

  const result: OrderRow[] = [];
  for (const [, group] of phoneMap) {
    // Sort by created_at desc, pick the latest
    group.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const latest = { ...group[0], _customerOrderCount: group.length };
    result.push(latest);
  }

  // Maintain original sort order (by created_at of the representative order)
  result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return result;
}

const AdminOrders = () => {
  // navigation no longer used — orders open in OrderQuickReviewModal
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab) || "review";

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState<"all" | "tbilisi" | "region">("all");
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [exportOpen, setExportOpen] = useState(false);
  const [fulfillOpen, setFulfillOpen] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const listRequest = useRef(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const { applyToCount, hasModifier, loaded: modifierLoaded } = useViewModifier();
  const { activeStore, loading: storeLoading } = useStore();
  const { isAdmin, user, isPresentation } = useAdminAuth();
  const preferencesReady = modifierLoaded && !storeLoading;
  // Queue-only operators: view-only list (no bulk actions, status/address edits, Send to Onway or other CTAs).
  const viewOnly = useCallQueueAccess().queueOnly;
  const onwayReview = useOnwayReview(isAdmin && !viewOnly && activeStore !== "A");

  const countsQuery = useQuery({
    queryKey: ["admin-order-counts", user?.id, activeStore, isPresentation],
    enabled: preferencesReady && !!user,
    queryFn: async () => {
      const ids = await presentationOrderIds();
      const { data, error } = await supabase.rpc("admin_order_counts", {
        p_store: activeStore, ...(ids ? { p_order_ids: ids } : {}),
      });
      if (error) throw error;
      return data as unknown as AdminOrderCounts;
    },
    // Re-entering this screen/reloading must validate counts, not flash an older cached snapshot.
    staleTime: 0,
    refetchOnMount: "always",
    retry: 2,
  });
  const counts = preferencesReady && countsQuery.isFetchedAfterMount && !countsQuery.isError && countsQuery.data
    ? displayedOrderCounts(countsQuery.data, applyToCount) : null;
  const fetchCounts = useCallback(() => { void countsQuery.refetch(); }, [countsQuery.refetch]);

  // Only the Ready tab hides Onway-review orders; a stable string key avoids reloading the list on every 30s poll.
  const reviewKey = activeTab === "ready" ? onwayReview.rows.map(r => r.order_id).sort().join(",") : "";
  const readyReviewLoaded = activeTab !== "ready" || onwayReview.loaded;
  const fetchOrders = useCallback(async (isRefresh = false) => {
    const request = ++listRequest.current;
    if (!preferencesReady || !readyReviewLoaded) {
      setLoading(true);
      return;
    }
    setListError(null);
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
    let query = supabase
      .from("orders")
      .select("id, public_order_number, created_at, customer_name, customer_phone, city, region, total, status, assigned_to, tracking_number, is_confirmed, is_fulfilled, is_tbilisi, risk_score, risk_level, risk_reasons, review_required, auto_confirmed, tags, internal_note, operator_viewed_at, operator_review_status, call_outcome, call_attempt_count, next_call_after, final_cancel_reason, is_return, original_order_id, return_reason, order_items(image_url, quantity, sku, title, is_gift)")
      .not("tags", "cs", "{test_sku}");

    // Tab-based filtering
    if (activeTab === "review") {
      query = query
        .eq("is_fulfilled", false)
        .neq("status", "merged")
        .neq("status", "canceled")
        .neq("status", "returned")
        .neq("status", "return_review")
        .not("status", "in", "(shipped,delivered,packed)")
        .or("status.in.(new,on_hold,pending_bump),is_confirmed.eq.false,review_required.eq.true")
        .order("risk_score", { ascending: false })
        .order("created_at", { ascending: false });
    } else if (activeTab === "ready") {
      query = query
        .eq("status", "confirmed")
        .eq("is_confirmed", true)
        .eq("review_required", false)
        .eq("is_fulfilled", false)
        .neq("status", "merged")
        .order("created_at", { ascending: false });
    } else if (activeTab === "fulfilled") {
      query = query
        .eq("is_fulfilled", true)
        .not("status", "in", "(canceled,returned,merged)")
        .order("created_at", { ascending: false });
    } else if (activeTab === "returns") {
      query = query
        .eq("status", "return_review")
        .order("created_at", { ascending: false });
    } else if (activeTab === "merged") {
      query = query
        .eq("status", "merged")
        .order("created_at", { ascending: false });
    } else if (activeTab === "canceled") {
      query = query
        .in("status", ["canceled", "returned"])
        .order("created_at", { ascending: false });
    } else if (activeTab === "all") {
      query = query
        .neq("status", "merged")
        .order("created_at", { ascending: false });
    }

    // Date filter
    const dateRange = getDateRange(dateFilter);
    if (dateRange.from) query = query.gte("created_at", dateRange.from);
    if ((dateRange as any).to) query = query.lt("created_at", (dateRange as any).to);

    // Location filter
    if (locationFilter === "tbilisi") query = query.eq("is_tbilisi", true);
    if (locationFilter === "region") query = query.eq("is_tbilisi", false);

    // Search
    if (search.trim()) {
      query = query.or(
        `public_order_number.ilike.%${search}%,customer_name.ilike.%${search}%,customer_phone.ilike.%${search}%`
      );
    }

    const { data, error } = await query.limit(1000);
    if (error) throw error;
    let result = await filterOrdersForStore((data as unknown as OrderRow[]) || [], activeStore);
    if (request !== listRequest.current) return;
    // If modifier is active, trim the visible list to match the modified count
    if (hasModifier) {
      const targetLen = applyToCount(result.length);
      result = result.slice(0, targetLen);
    }

    // Group by normalized phone: show only latest order per customer, track duplicates
    const reviewIds = new Set(reviewKey ? reviewKey.split(",") : []);
    const grouped = groupOrdersByPhone(activeTab === "ready" ? result.filter(o => !reviewIds.has(o.id)) : result);
    setOrders(grouped);
    setLastRefreshed(new Date());
    } catch (error) {
      if (request === listRequest.current) setListError(error instanceof Error ? error.message : "Could not load orders. Please retry.");
    } finally {
      if (request === listRequest.current) { setLoading(false); setRefreshing(false); }
    }
  }, [activeTab, dateFilter, locationFilter, search, hasModifier, applyToCount, activeStore, reviewKey, preferencesReady, readyReviewLoaded]);

  useEffect(() => {
    setSelectedIds([]);
    fetchOrders();
    return () => { listRequest.current += 1; };
  }, [fetchOrders]);

  const switchTab = (tab: Tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setSelectedIds([]);
  };

  const approveReturn = async (orderId: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ status: "confirmed", is_confirmed: true, review_required: false })
      .eq("id", orderId);
    if (!error) {
      await supabase.from("order_events").insert({
        order_id: orderId, actor: "admin", event_type: "return_approved", payload: {} as any,
      });
      fetchOrders(true);
      fetchCounts();
    }
  };

  const openOrder = (orderId: string) => {
    setActiveOrderId(orderId);
  };

  const activeIndex = useMemo(
    () => (activeOrderId ? orders.findIndex((o) => o.id === activeOrderId) : -1),
    [activeOrderId, orders]
  );

  const goPrev = () => {
    if (activeIndex > 0) setActiveOrderId(orders[activeIndex - 1].id);
  };
  const goNext = () => {
    if (activeIndex >= 0 && activeIndex < orders.length - 1) setActiveOrderId(orders[activeIndex + 1].id);
  };

  const handleOrderUpdated = useCallback((orderId: string, patch: Record<string, unknown>) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? ({ ...o, ...(patch as Partial<OrderRow>) } as OrderRow) : o
      )
    );
    fetchCounts();
  }, [fetchCounts]);

  const lastSelectedIndexRef = useRef<number | null>(null);

  const toggleSelect = (id: string, index: number, shiftKey = false) => {
    if (shiftKey && lastSelectedIndexRef.current !== null) {
      const start = Math.min(lastSelectedIndexRef.current, index);
      const end = Math.max(lastSelectedIndexRef.current, index);
      const rangeIds = orders.slice(start, end + 1).map(o => o.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...rangeIds])));
      lastSelectedIndexRef.current = index;
      return;
    }
    lastSelectedIndexRef.current = index;
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };


  const toggleSelectAll = () => {
    if (selectedIds.length === orders.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(orders.map(o => o.id));
    }
  };

  const isReviewTab = activeTab === "review";

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-foreground">Orders</h1>
          <ToggleStore />
        </div>
        <div className="flex gap-2 items-center">
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {lastRefreshed.toLocaleTimeString("ka-GE", { hour: "2-digit", minute: "2-digit" })}
          </span>
          <Button
            onClick={() => { fetchOrders(true); fetchCounts(); }}
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={refreshing}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            განახლება
          </Button>
          {!viewOnly && (
            <>
              <Button onClick={() => setFulfillOpen(true)} variant="outline" className="gap-2">
                <Upload className="w-4 h-4" />
                Mass Fulfill
              </Button>
              <Button onClick={() => setExportOpen(true)} variant="outline" className="gap-2">
                <Download className="w-4 h-4" />
                Export to Courier
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border pb-0 overflow-x-auto">
        <button
          onClick={() => switchTab("review")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "review"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Needs Review
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-muted text-foreground min-w-8 text-center tabular-nums" aria-label="Under Review count">
              {counts ? counts.review : "…"}
            </span>
        </button>
        <button
          onClick={() => switchTab("ready")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "ready"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Confirmed
          {onwayReview.rows.length > 0 && <span className="rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-xs">{onwayReview.rows.length} need review</span>}
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-muted text-foreground min-w-8 text-center tabular-nums" aria-label="Confirmed count">
              {counts ? counts.ready : "…"}
            </span>
        </button>
        <button
          onClick={() => switchTab("fulfilled")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === "fulfilled"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Fulfilled
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-muted text-foreground min-w-8 text-center tabular-nums" aria-label="Fulfilled count">
              {counts ? counts.fulfilled : "…"}
            </span>
        </button>
        <button
          onClick={() => switchTab("returns")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === "returns"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Returns <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-muted text-foreground tabular-nums">{counts ? counts.returns : "…"}</span>
        </button>
        <button
          onClick={() => switchTab("merged")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === "merged"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Merged
        </button>
        <button
          onClick={() => switchTab("canceled")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === "canceled"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Canceled/Returned
        </button>
        <button
          onClick={() => switchTab("all")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-all ${
            activeTab === "all"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          All
        </button>
      </div>

      {countsQuery.isError && <p role="alert" className="text-sm text-destructive">Could not load order totals. Please refresh to retry.</p>}
      {isReviewTab && <section aria-label="Under Review breakdown" className="border-b border-border pb-4">
        <div className="flex flex-wrap items-baseline gap-2 mb-3">
          <h2 className="font-bold text-foreground">Under Review</h2>
          <span className="text-sm text-muted-foreground">{counts ? `${counts.review} orders` : "Loading totals…"} · {activeStore === "ALL" ? "All stores" : `Store ${activeStore}`}</span>
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-x-4 gap-y-3">
          {REVIEW_CATEGORIES.map(key => <div key={key}>
            <dt className="text-sm text-muted-foreground">{{ untouched: "New · untouched", opened: "Opened · uncalled", retry: "Retries", due: "Callbacks · due", scheduled: "Callbacks · scheduled", held: "Issue hold", other: "Other" }[key]}</dt>
            <dd className="text-xl font-bold text-foreground tabular-nums" data-review-category={key}>{counts ? counts.breakdown[key] : "…"}</dd>
          </div>)}
        </dl>
      </section>}

      {/* Bulk Actions */}
      {viewOnly && (
        <div className="rounded-lg border border-border bg-muted px-3 py-2 text-sm font-semibold">
          მხოლოდ ნახვა / View only — ზარები და ცვლილებები ზარების რიგიდან / calls and changes are made from the Call Queue
        </div>
      )}
      {!viewOnly && selectedIds.length > 0 && (
        <BulkActionsBar
          selectedIds={selectedIds}
          orders={orders.map(o => ({ id: o.id, status: o.status, is_confirmed: o.is_confirmed, version: 0 }))}
          onComplete={() => { fetchOrders(); fetchCounts(); }}
          onClearSelection={() => setSelectedIds([])}
          onMergeRequest={() => setMergeOpen(true)}
        />
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search order #, name, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
        <div className="flex gap-1.5">
          {DATE_FILTERS.map((d) => (
            <button
              key={d.value}
              onClick={() => setDateFilter(d.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                dateFilter === d.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {([
            { label: "All", value: "all" as const },
            { label: "თბილისი", value: "tbilisi" as const },
            { label: "რეგიონი", value: "region" as const },
          ]).map((loc) => (
            <button
              key={loc.value}
              onClick={() => setLocationFilter(loc.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                locationFilter === loc.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              {loc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {listError && <p role="alert" className="text-sm text-destructive">{listError}</p>}
      {!viewOnly && <CustomerRequestsPanel />}
      {!viewOnly && <DeliveryProblemsPanel />}
      {!viewOnly && activeTab === "ready" && onwayReview.error && <p className="text-destructive text-sm">{onwayReview.error}</p>}
      {!viewOnly && activeTab === "ready" && <OnwayReviewPanel rows={onwayReview.rows} onUpdated={() => { void onwayReview.refresh(); void fetchOrders(true); void fetchCounts(); }} />}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : listError && orders.length === 0 ? null : orders.length === 0 ? (
        <p className="text-center py-12 text-muted-foreground">
          {activeTab === "review" ? "No orders need review 🎉" : "No orders found"}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {!viewOnly && (
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={orders.length > 0 && selectedIds.length === orders.length}
                      onChange={toggleSelectAll}
                      className="accent-primary"
                    />
                  </th>
                )}
                <th className="text-left px-4 py-3 font-bold">Order</th>
                <th className="text-left px-4 py-3 font-bold">Date</th>
                <th className="text-left px-4 py-3 font-bold">Customer</th>
                <th className="text-left px-4 py-3 font-bold">Items</th>
                <th className="text-left px-4 py-3 font-bold">Total</th>
                <th className="text-left px-4 py-3 font-bold">Status</th>
                {isReviewTab && <th className="text-left px-4 py-3 font-bold">Risk</th>}
                <th className="text-left px-4 py-3 font-bold">Fulfillment</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order, rowIndex) => {
                const isUnviewed = isReviewTab && !order.operator_viewed_at;
                return (
                <tr
                  key={order.id}
                  onClick={() => openOrder(order.id)}
                  className={`border-t border-border hover:bg-muted/30 cursor-pointer transition-colors ${
                    selectedIds.includes(order.id) ? "bg-primary/5" : ""
                  } ${isUnviewed ? "bg-amber-50/40 dark:bg-amber-950/10 border-l-4 border-l-amber-400" : ""}`}
                >
                  {!viewOnly && (
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(order.id)}
                        onChange={() => {}}
                        onClick={(e) => toggleSelect(order.id, rowIndex, e.shiftKey)}
                        className="accent-primary"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <span className="font-bold text-primary">{order.public_order_number}</span>
                    {isUnviewed && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">ახალი</span>
                    )}
                    {(order as any).is_return && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-100 text-orange-800">RETURN</span>
                    )}
                    {order.tags?.includes("auto_merged") && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">Merged</span>
                    )}
                    {order.auto_confirmed && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-600">Auto</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {new Date(order.created_at).toLocaleDateString("ka-GE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">
                      {order.customer_name}
                      {(order._customerOrderCount ?? 0) > 1 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {order._customerOrderCount} orders
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground">{order.customer_phone}</span>
                      {!viewOnly && <CallButton
                        orderId={order.id}
                        phone={order.customer_phone}
                        customerName={order.customer_name}
                        label=""
                        className="h-9 w-9 p-0 rounded-full shrink-0"
                      />}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {order.order_items?.filter((item) => !item.is_gift).slice(0, 4).map((item, i) => (
                        <div key={i} className="w-8 h-8 rounded border border-border overflow-hidden flex-shrink-0">
                          <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {hasGiftLine(order.order_items) && (
                        <span className="self-center whitespace-nowrap rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success">{itemSummary(order.order_items)}</span>
                      )}
                      {(order.order_items?.length || 0) > 4 && (
                        <div className="w-8 h-8 rounded bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground">
                          +{order.order_items.length - 4}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold">{Number(order.total).toFixed(1)} ₾</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      {!viewOnly && order.status === "return_review" && (
                        <button
                          onClick={(e) => { e.stopPropagation(); approveReturn(order.id); }}
                          className="px-2.5 py-1 rounded-full text-xs font-bold w-fit bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                      )}
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize w-fit ${statusColor[order.status] || "bg-muted text-foreground"}`}>
                        {order.status.replace("_", " ")}
                      </span>
                      {(() => {
                        const oc = order.call_outcome || order.operator_review_status;
                        if (!oc || !OUTCOME_LABEL[oc]) return null;
                        return (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border w-fit ${OUTCOME_BADGE_CLS[oc]}`}>
                            {OUTCOME_LABEL[oc]}
                          </span>
                        );
                      })()}
                      {order.review_required && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 w-fit">
                          Review needed
                        </span>
                      )}
                      {Number(order.call_attempt_count || 0) > 0 && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border w-fit ${
                            order.call_attempt_count === 1
                              ? "bg-amber-100 text-amber-800 border-amber-300"
                              : order.call_attempt_count === 2
                              ? "bg-orange-100 text-orange-800 border-orange-300"
                              : "bg-red-100 text-red-800 border-red-300"
                          }`}
                        >
                          არ პასუხობს {order.call_attempt_count}/3
                        </span>
                      )}
                      {order.next_call_after && order.status === "on_hold" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-blue-50 text-blue-800 border-blue-300 w-fit">
                          ⏰ {new Date(order.next_call_after).toLocaleString("ka-GE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      )}
                    </div>
                  </td>
                  {isReviewTab && (
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <RiskBadge riskLevel={order.risk_level} riskScore={order.risk_score} compact />
                        <div className="flex flex-wrap gap-1">
                          {order.risk_reasons?.slice(0, 3).map((r, i) => (
                            <span key={i} className="px-1.5 py-0.5 rounded text-[9px] bg-muted text-muted-foreground">
                              {r.split(" (")[0]}
                            </span>
                          ))}
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <FulfillmentBadge isConfirmed={order.is_confirmed} isFulfilled={order.is_fulfilled} />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <OrdersExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <MassFulfillModal
        open={fulfillOpen}
        onClose={() => setFulfillOpen(false)}
        onComplete={() => { fetchOrders(); fetchCounts(); }}
      />
      <ManualMergeModal
        open={mergeOpen}
        orderIds={selectedIds}
        onClose={() => setMergeOpen(false)}
        onComplete={() => { setSelectedIds([]); fetchOrders(); fetchCounts(); }}
      />
      {viewOnly && (
        <Dialog open={!!activeOrderId} onOpenChange={(o) => !o && setActiveOrderId(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogTitle className="sr-only">Order (view only)</DialogTitle>
            {activeOrderId && <OrderViewOnly orderId={activeOrderId} />}
          </DialogContent>
        </Dialog>
      )}
      {!viewOnly && <OrderQuickReviewModal
        orderId={activeOrderId}
        onClose={() => setActiveOrderId(null)}
        onPrev={goPrev}
        onNext={goNext}
        hasPrev={activeIndex > 0}
        hasNext={activeIndex >= 0 && activeIndex < orders.length - 1}
        onOrderUpdated={handleOrderUpdated}
      />}
    </div>
  );
};

export default AdminOrders;
