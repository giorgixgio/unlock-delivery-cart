import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Tag, Loader2 } from "lucide-react";
import { tierBasePrice } from "@/lib/priceTests";
import { getQtyDiscountPct, getDiscountedTotal, getLandingQtyOptions } from "@/lib/landingDiscounts";
import { logSystemEvent } from "@/lib/systemEventService";
import { normalizeOrderAmounts } from "@/lib/orderPricing";

interface Item {
  id: string;
  sku: string;
  title: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface Props {
  demoApply?: (qty: number) => void;
  /** Catalog single-unit price, supplied by demo mode to avoid a database read. */
  basePrice?: number;
  orderId: string;
  items: Item[];
  actor: string;
  disabled?: boolean;
  onApplied: () => void;
}

/** Fallback only when the catalog price is unavailable; discounted lines cannot reliably be reversed after rounding. */
const inferBasePrice = (item: Item) => {
  const currentPct = getQtyDiscountPct(item.quantity, item.sku);
  return currentPct > 0
    ? Math.round((Number(item.unit_price) / (1 - currentPct / 100)) * 100) / 100
    : Number(item.unit_price);
};

/**
 * One-click operator buttons that apply the same quantity offers shown on /p/ landings.
 * The catalog's single-unit price is the base; reversing a discounted line would drift after rounding.
 */
const LandingQtyDiscountActions = ({ orderId, items, actor, disabled, onApplied, demoApply, basePrice: providedBasePrice }: Props) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [resolvedBasePrice, setResolvedBasePrice] = useState<number | null>(providedBasePrice ?? null);
  const item = items.length === 1 ? items[0] : null;
  const isDemo = Boolean(demoApply);

  useEffect(() => {
    let cancelled = false;
    if (!item) return () => { cancelled = true; };
    const fallback = inferBasePrice(item);
    if (providedBasePrice != null) {
      setResolvedBasePrice(Number(providedBasePrice));
      return () => { cancelled = true; };
    }
    if (isDemo) {
      setResolvedBasePrice(fallback);
      return () => { cancelled = true; };
    }

    setResolvedBasePrice(null);
    void (async () => {
      const { data, error } = await supabase
        .from("products")
        .select("price")
        .eq("sku", item.sku)
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      setResolvedBasePrice(!error && data?.price != null ? tierBasePrice(item.sku, Number(data.price), item.quantity, Number(item.line_total)) : fallback);
    })().catch(() => {
      if (!cancelled) setResolvedBasePrice(fallback);
    });
    return () => { cancelled = true; };
  }, [item?.id, item?.sku, providedBasePrice, isDemo]);

  if (!item) return null;
  const basePrice = resolvedBasePrice ?? inferBasePrice(item);
  const priceReady = resolvedBasePrice != null;

  const apply = async (qty: number) => {
    if (demoApply) { demoApply(qty); return; }
    setBusy(qty);
    try {
      const newLineTotal = getDiscountedTotal(basePrice, qty, item.sku);
      const newUnitPrice = Math.round((newLineTotal / qty) * 100) / 100;

      const { error: itemErr } = await supabase
        .from("order_items")
        .update({ quantity: qty, unit_price: newUnitPrice, line_total: newLineTotal })
        .eq("id", item.id);
      if (itemErr) throw itemErr;

      // Recalculate order totals
      const { data: allItems } = await supabase
        .from("order_items")
        .select("line_total")
        .eq("order_id", orderId);
      const newSubtotal = (allItems || []).reduce((s, i) => s + Number(i.line_total), 0);

      const { data: orderRow } = await supabase
        .from("orders")
        .select("shipping_fee, discount_total")
        .eq("id", orderId)
        .single();
      const shipping = Number(orderRow?.shipping_fee || 0);
      const discount = Number(orderRow?.discount_total || 0);
      const normalized = normalizeOrderAmounts(newSubtotal, shipping, discount);

      const { error: ordErr } = await supabase
        .from("orders")
        .update({ subtotal: normalized.subtotal, total: normalized.total })
        .eq("id", orderId);
      if (ordErr) throw ordErr;

      await logSystemEvent({
        entityType: "order",
        entityId: orderId,
        eventType: "ORDER_ITEM_UPDATE" as any,
        actorId: actor,
        payload: {
          item_id: item.id,
          sku: item.sku,
          action: "landing_qty_discount_applied",
          qty,
          discount_pct: getQtyDiscountPct(qty, item.sku),
          base_price: basePrice,
          new_unit_price: newUnitPrice,
          new_line_total: newLineTotal,
        },
      });

      await supabase.from("order_events").insert({
        order_id: orderId,
        actor,
        event_type: "landing_qty_discount",
        payload: {
          qty, from: item.quantity, to: qty, discount_pct: getQtyDiscountPct(qty, item.sku), sku: item.sku,
          before_total: Number(item.line_total), after_total: newLineTotal,
          delta_total: newLineTotal - Number(item.line_total),
        } as any,
      });

      toast({ title: `${qty} ცალის ფასდაკლება გამოყენებულია`, description: `სულ: ${newLineTotal.toFixed(2)} ₾` });
      onApplied();
    } catch (e: any) {
      toast({ title: "ვერ მოხერხდა", description: e.message, variant: "destructive" });
    }
    setBusy(null);
  };

  const options = getLandingQtyOptions(item.sku).map((qty) => ({
    qty,
    label: qty === 1 ? "1 ცალი (საბაზო)" : `${qty} ცალი −${getQtyDiscountPct(qty, item.sku)}%`,
  }));

  return (
    <div className="mt-3 rounded-md border border-dashed border-border bg-muted/40 p-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Tag className="w-3.5 h-3.5 text-primary" />
        <span className="text-xs font-semibold">Landing ფასდაკლების სწრაფი გამოყენება</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const isActive = item.quantity === o.qty;
          const total = getDiscountedTotal(basePrice, o.qty, item.sku);
          return (
            <Button
              key={o.qty}
              size="sm"
              variant={isActive ? "default" : "outline"}
              disabled={disabled || busy !== null || isActive || !priceReady}
              onClick={() => apply(o.qty)}
              className="h-8 text-xs"
            >
              {busy === o.qty ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
              {o.label} · {total.toFixed(2)} ₾
            </Button>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">
        საბაზო ფასი: {priceReady ? `${basePrice.toFixed(2)} ₾` : "იტვირთება…"} · ცვლის რაოდენობას და ერთეულის ფასს ისე, რომ ჯამი ემთხვეოდეს landing-ს.
      </p>
    </div>
  );
};

export default LandingQtyDiscountActions;
