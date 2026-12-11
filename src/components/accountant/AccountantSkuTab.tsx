import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { buildCsv, formatMoney, triggerCsvDownload } from "@/lib/accountantUtils";
import { getInvoiceProductName } from "@/lib/accountantInvoiceNames";

export interface AccountantSkuRow {
  sku: string;
  title: string;
  units_sold: number;
  orders_count: number;
  returned_count?: number;
  net_payout_attributed: number;
  /** Money the customer paid for this product (order total minus their delivery fee). */
  gross_amount?: number;
  /** gross_amount / units_sold — what one unit of this SKU actually sold for. */
  avg_selling_price?: number;
  is_gift?: boolean;
}

interface Props {
  rows: AccountantSkuRow[];
  totalNetPayout: number;
  totalUnits: number;
  totalGiftUnits?: number;
  totalGross?: number;
  from: string;
  to: string;
  loading: boolean;
}

const AccountantSkuTab = ({ rows, totalNetPayout, totalUnits, totalGiftUnits = 0, totalGross = 0, from, to, loading }: Props) => {
  const handleDownloadCsv = () => {
    const headers = ["SKU", "Product title", "Invoice product name (customs)", "Gift", "Units sold", "Paid deliveries containing SKU", "Returned count (final declines in selected period)", "Selling price per unit (excl. delivery fee)", "Product money paid (excl. delivery fee)", "Money received in bank"];
    const csvRows: Array<Array<string | number>> = rows.map((r) => [
      r.sku,
      r.title,
      getInvoiceProductName(r.sku, r.title) ?? "Not in import document",
      r.is_gift ? "yes" : "no",
      String(r.units_sold),
      String(r.orders_count),
      Number(r.returned_count ?? 0),
      Number(r.avg_selling_price ?? 0),
      Number(r.gross_amount ?? 0),
      Number(r.net_payout_attributed),
    ]);
    csvRows.push(["TOTAL RECEIVED IN BANK", "", "", "", String(totalUnits), "", "", "", Number(totalGross), Number(totalNetPayout)]);
    const csv = buildCsv(headers, csvRows);
    triggerCsvDownload(csv, `sales_by_sku_${from}_${to}.csv`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Successful paid deliveries only · money already received in the bank
          {totalGross > 0 && <> · customers paid {formatMoney(totalGross)} for the products (delivery fees excluded)</>}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadCsv}
          disabled={loading || rows.length === 0}
        >
          <Download className="w-3.5 h-3.5 mr-1.5" />
          Download CSV
        </Button>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">SKU</th>
              <th className="text-left px-3 py-2.5 font-semibold">Product title</th>
              <th className="text-left px-3 py-2.5 font-semibold">Invoice product name (customs)</th>
              <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Gift</th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Units sold</th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Paid deliveries</th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">
                Returned count
                <div className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground">final declines · selected period</div>
              </th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">
                Selling price
                <div className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground">
                  per unit · excl. delivery
                </div>
              </th>
              <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Money received</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">
                  {loading ? "Loading..." : "No paid deliveries in this period."}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={`${r.sku}-${r.is_gift ? "gift" : "paid"}`}
                  className={`border-t border-border hover:bg-muted/30 ${r.is_gift ? "bg-muted/20" : ""}`}
                >
                  <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{r.sku}</td>
                  <td className="px-3 py-2">{r.title}</td>
                  <td className="px-3 py-2 min-w-[240px]">{getInvoiceProductName(r.sku, r.title) ?? <span className="text-muted-foreground">Not in import document</span>}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {r.is_gift ? (
                      <span className="inline-block px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                        Yes
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.units_sold.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.orders_count.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-destructive">{(r.returned_count ?? 0).toLocaleString()}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">
                    {r.is_gift ? (
                      <span className="text-muted-foreground">{formatMoney(r.avg_selling_price)}</span>
                    ) : (
                      formatMoney(r.avg_selling_price)
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{formatMoney(r.net_payout_attributed)}</td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-muted/60 border-t-2 border-border font-bold">
              <tr>
                <td className="px-3 py-2.5" colSpan={4}>Total received in bank</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  <div>{totalUnits.toLocaleString()}</div>
                  {totalGiftUnits > 0 && (
                    <div className="text-[11px] font-normal text-muted-foreground">
                      +{totalGiftUnits.toLocaleString()} gift
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5" />
                <td className="px-3 py-2.5" />
                <td className="px-3 py-2.5" />
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(totalNetPayout)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default AccountantSkuTab;