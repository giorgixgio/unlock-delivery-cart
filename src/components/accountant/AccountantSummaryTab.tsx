import { Fragment, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, Download, Loader2 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  buildCsv,
  formatMoney,
  triggerCsvDownload,
  type GroupByOption,
} from "@/lib/accountantUtils";
import { supabase } from "@/integrations/supabase/client";

export interface SummaryPeriodRow {
  period_key: string;
  period_label: string;
  orders: number;
  units: number;
  gift_units?: number;
  onway_fees: number;
  failed_orders: number;
  failed_fees: number;
  net_payout: number;
  is_pending?: boolean;
}

export interface SummaryKpis {
  delivered_orders: number;
  units_sold: number;
  gift_units?: number;
  onway_fees: number;
  failed_orders: number;
  failed_delivery_fees: number;
  net_payout: number;
  pending_payout: number;
  avg_net_payout: number;
}

interface ReturnedItemRow {
  shipment_id: string;
  event_date: string;
  payout_date: string;
  tracking_number: string;
  order_number: string;
  store: string;
  source: string;
  skus_summary: string;
  titles_summary: string;
  units: number;
  failed_fee: number;
}

interface Props {
  periods: SummaryPeriodRow[];
  kpis: SummaryKpis;
  groupBy: GroupByOption;
  from: string;
  to: string;
  store: string;
  source: string;
  skuSearch: string;
  loading: boolean;
}

const PERIOD_HEADER: Record<GroupByOption, string> = {
  day: "Delivery date",
  week: "Week (Mon–Sun)",
  month: "Month",
  payout_date: "Expected payout date",
};

const AccountantSummaryTab = ({
  periods,
  kpis,
  groupBy,
  from,
  to,
  store,
  source,
  skuSearch,
  loading,
}: Props) => {
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);
  const [returnedRows, setReturnedRows] = useState<Record<string, ReturnedItemRow[]>>({});
  const [returnedLoading, setReturnedLoading] = useState<string | null>(null);
  const [returnedErrors, setReturnedErrors] = useState<Record<string, string>>({});
  const generation = useRef(0);
  const totalActualNet = Number((kpis.net_payout + kpis.pending_payout).toFixed(2));

  useEffect(() => {
    generation.current += 1;
    setExpandedPeriod(null);
    setReturnedRows({});
    setReturnedErrors({});
    setReturnedLoading(null);
  }, [from, to, groupBy, store, source, skuSearch]);

  const loadReturnedItems = async (periodKey: string) => {
    const requestGeneration = generation.current;
    setReturnedLoading(periodKey);
    setReturnedErrors((current) => ({ ...current, [periodKey]: "" }));
    const { data, error } = await supabase.rpc("accountant_returned_items", {
      p_from: from,
      p_to: to,
      p_group_by: groupBy,
      p_period_key: periodKey,
      p_store: store,
      p_source: source,
      p_sku_search: skuSearch || null,
    });
    if (requestGeneration !== generation.current) return;
    if (error) {
      setReturnedErrors((current) => ({
        ...current,
        [periodKey]: error.message || "Failed to load returned items",
      }));
    } else {
      const parsed = data as unknown as { rows?: ReturnedItemRow[] };
      setReturnedRows((current) => ({ ...current, [periodKey]: parsed.rows ?? [] }));
    }
    setReturnedLoading(null);
  };

  const toggleReturnedItems = (periodKey: string) => {
    if (expandedPeriod === periodKey) {
      setExpandedPeriod(null);
      return;
    }
    setExpandedPeriod(periodKey);
    if (!returnedRows[periodKey]) void loadReturnedItems(periodKey);
  };

  const handleDownloadCsv = () => {
    const headers = [
      PERIOD_HEADER[groupBy],
      "Delivered orders",
      "Units sold",
      "Delivered Onway fees",
      "Final declined",
      "Failed delivery fees",
      "Period net payout (includes pending)",
      "Status",
    ];
    const rows: Array<Array<string | number>> = periods.map((p) => [
      p.period_label,
      String(p.orders),
      String(p.units),
      Number(p.onway_fees),
      Number(p.failed_orders ?? 0),
      Number(p.failed_fees ?? 0),
      Number(p.net_payout),
      p.is_pending ? "Pending" : "",
    ]);
    rows.push([
      "PERIOD SUBTOTAL (includes pending)",
      String(kpis.delivered_orders),
      String(kpis.units_sold),
      Number(kpis.onway_fees),
      Number(kpis.failed_orders),
      Number(kpis.failed_delivery_fees),
      totalActualNet,
      "",
    ]);
    rows.push(["Less: pending payout", "", "", "", "", "", -Number(kpis.pending_payout), ""]);
    rows.push(["PAID-OUT NET PAYOUT", "", "", "", "", "", Number(kpis.net_payout), ""]);
    const csv = buildCsv(headers, rows);
    triggerCsvDownload(csv, `sales_summary_${from}_${to}.csv`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Grouped by {PERIOD_HEADER[groupBy].toLowerCase()} · Asia/Tbilisi timezone
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadCsv}
          disabled={loading || periods.length === 0}
        >
          <Download className="w-3.5 h-3.5 mr-1.5" />
          Download CSV
        </Button>
      </div>

      {periods.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-3 sm:p-4">
          <div className="text-xs font-semibold text-muted-foreground mb-2">
            Period net payout, including pending (GEL)
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periods} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                <XAxis
                  dataKey="period_key"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: number) => [formatMoney(value), "Actual net"]}
                  labelFormatter={(label) => `${PERIOD_HEADER[groupBy]}: ${label}`}
                />
                <Bar dataKey="net_payout" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2.5 font-semibold">{PERIOD_HEADER[groupBy]}</th>
              <th className="text-right px-3 py-2.5 font-semibold">Orders</th>
              <th className="text-right px-3 py-2.5 font-semibold">Units</th>
              <th className="text-right px-3 py-2.5 font-semibold">Delivered fees</th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Final declined</th>
              <th className="text-right px-3 py-2.5 font-semibold">Failed fees</th>
              <th className="text-right px-3 py-2.5 font-semibold">Period net (includes pending)</th>
            </tr>
          </thead>
          <tbody>
            {periods.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                  {loading ? "Loading..." : "No delivered sales in this period."}
                </td>
              </tr>
            ) : (
              periods.map((p) => {
                const isExpanded = expandedPeriod === p.period_key;
                const details = returnedRows[p.period_key] ?? [];
                const detailsLoading = returnedLoading === p.period_key;
                const detailsError = returnedErrors[p.period_key];
                return (
                  <Fragment key={p.period_key}>
                    <tr className={`border-t border-border hover:bg-muted/30 ${p.is_pending ? "text-muted-foreground" : ""}`}>
                      <td className="px-3 py-2 font-medium whitespace-nowrap">
                        {p.period_label}
                        {p.is_pending && (
                          <span className="ml-2 inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.orders.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.units.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatMoney(p.onway_fees)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-destructive">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          <span>{(p.failed_orders ?? 0).toLocaleString()}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            disabled={(p.failed_orders ?? 0) === 0}
                            onClick={() => toggleReturnedItems(p.period_key)}
                            aria-label={`${isExpanded ? "Hide" : "Show"} returned items for ${p.period_label}`}
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </Button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-destructive">{formatMoney(p.failed_fees ?? 0)}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium">{formatMoney(p.net_payout)}</td>
                    </tr>
                    {isExpanded && (
                      <tr className="border-t border-border bg-muted/20">
                        <td colSpan={7} className="px-3 py-3">
                          <div className="rounded-md border border-border bg-card overflow-x-auto">
                            <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-border">
                              <span className="text-xs font-semibold">Returned items · {p.period_label}</span>
                              {!detailsLoading && !detailsError && (
                                <span className="text-xs text-muted-foreground">{details.length.toLocaleString()} shipments</span>
                              )}
                            </div>
                            {detailsLoading ? (
                              <div className="flex items-center justify-center gap-2 px-3 py-6 text-xs text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" /> Loading returned items...
                              </div>
                            ) : detailsError ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-4 text-xs text-destructive">
                                <span>{detailsError}</span>
                                <Button type="button" variant="outline" size="sm" onClick={() => void loadReturnedItems(p.period_key)}>
                                  Try again
                                </Button>
                              </div>
                            ) : details.length === 0 ? (
                              <div className="px-3 py-5 text-center text-xs text-muted-foreground">No returned item details found.</div>
                            ) : (
                              <table className="w-full text-xs">
                                <thead className="bg-muted/40 text-muted-foreground">
                                  <tr>
                                    <th className="text-left px-3 py-2 font-medium whitespace-nowrap">Decline date</th>
                                    <th className="text-left px-3 py-2 font-medium">Tracking</th>
                                    <th className="text-left px-3 py-2 font-medium">Order #</th>
                                    <th className="text-left px-3 py-2 font-medium">Returned items</th>
                                    <th className="text-right px-3 py-2 font-medium">Units</th>
                                    <th className="text-right px-3 py-2 font-medium whitespace-nowrap">Failed fee</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {details.map((item) => (
                                    <tr key={item.shipment_id} className="border-t border-border">
                                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">{item.event_date}</td>
                                      <td className="px-3 py-2 whitespace-nowrap font-mono">{item.tracking_number}</td>
                                      <td className="px-3 py-2 whitespace-nowrap font-mono text-muted-foreground">{item.order_number || "—"}</td>
                                      <td className="px-3 py-2 min-w-[260px]">
                                        <div className="font-mono">{item.skus_summary}</div>
                                        <div className="mt-0.5 text-muted-foreground">{item.titles_summary}</div>
                                      </td>
                                      <td className="px-3 py-2 text-right tabular-nums">{item.units}</td>
                                      <td className="px-3 py-2 text-right tabular-nums text-destructive">{formatMoney(item.failed_fee)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
          {periods.length > 0 && (
            <tfoot className="bg-muted/60 border-t-2 border-border font-bold">
              <tr>
                <td className="px-3 py-2.5">Period subtotal (includes pending)</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{kpis.delivered_orders.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{kpis.units_sold.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(kpis.onway_fees)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-destructive">{kpis.failed_orders.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-destructive">{formatMoney(kpis.failed_delivery_fees)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(totalActualNet)}</td>
              </tr>
              <tr className="border-t border-border font-normal">
                <td colSpan={6} className="px-3 py-2.5">Less: pending payout</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(-kpis.pending_payout)}</td>
              </tr>
              <tr className="border-t-2 border-border">
                <td colSpan={6} className="px-3 py-2.5">Paid-out net payout</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(kpis.net_payout)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default AccountantSummaryTab;
