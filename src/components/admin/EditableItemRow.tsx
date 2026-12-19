import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Minus, Plus, Trash2, Pencil, Check, X } from "lucide-react";
import { logSystemEvent } from "@/lib/systemEventService";
import { tierBasePrice } from "@/lib/priceTests";
import { getTieredLineTotal, getTieredUnitPrice, getDiscountedTotal } from "@/lib/landingDiscounts";
import { normalizeOrderAmounts } from "@/lib/orderPricing";

interface ItemData {
  id: string;
  title: string;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  image_url: string;
  is_gift?: boolean | null;
}

interface EditableItemRowProps {
  item: ItemData;
  orderId: string;
  actor: string;
  canEdit: boolean;
  onUpdated: () => void;
}

const EditableItemRow = ({ item, orderId, actor, canEdit, onUpdated }: EditableItemRowProps) => {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(item.quantity);
  const [saving, setSaving] = useState(false);
  const [basePrice, setBasePrice] = useState<number | null>(null);

  // Catalog base price (1-unit price) so tier pricing matches the storefront.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("products")
        .select("price")
        .eq("sku", item.sku)
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      if (data?.price != null) {
        setBasePrice(tierBasePrice(item.sku, Number(data.price), item.quantity, Number(item.line_total)));
      } else {
        // Fallback: reverse the tier currently applied to this line.
        const current = Number(item.line_total) || Number(item.unit_price) * item.quantity;
        const perUnitAtOne = getDiscountedTotal(1, item.quantity, item.sku);
        setBasePrice(perUnitAtOne > 0 ? Math.round((current / perUnitAtOne) * 100) / 100 : Number(item.unit_price));
      }
    })();
    return () => { cancelled = true; };
  }, [item.sku, item.id]);

  const previewTotal =
    qty === item.quantity ? Number(item.line_total) : basePrice != null ? getTieredLineTotal(basePrice, qty, item.sku) : qty * Number(item.unit_price);
  const previewUnit =
    qty === item.quantity ? Number(item.unit_price) : basePrice != null ? getTieredUnitPrice(basePrice, qty, item.sku) : Number(item.unit_price);

  const handleSave = async () => {
    if (qty < 1) return;
    if (qty === item.quantity) { setEditing(false); return; }
    setSaving(true);
    try {
      const newLineTotal = previewTotal;
      const newUnitPrice = previewUnit;
      const { error } = await supabase
        .from("order_items")
        .update({ quantity: qty, line_total: newLineTotal, unit_price: newUnitPrice })
        .eq("id", item.id);
      if (error) throw error;

      // Recalculate order totals
      const { data: items } = await supabase
        .from("order_items")
        .select("line_total")
        .eq("order_id", orderId);
      const newSubtotal = (items || []).reduce((sum, i) => sum + Number(i.line_total), 0);

      const { data: orderData } = await supabase
        .from("orders")
        .select("shipping_fee, discount_total")
        .eq("id", orderId)
        .single();

      const shipping = Number(orderData?.shipping_fee || 0);
      const discount = Number(orderData?.discount_total || 0);
      const normalized = normalizeOrderAmounts(newSubtotal, shipping, discount);

      await supabase
        .from("orders")
        .update({
          subtotal: normalized.subtotal,
          total: normalized.total,
        })
        .eq("id", orderId);

      await logSystemEvent({
        entityType: "order",
        entityId: orderId,
        eventType: "ORDER_ITEM_UPDATE" as any,
        actorId: actor,
        payload: {
          item_id: item.id,
          sku: item.sku,
          before: { quantity: item.quantity, line_total: item.line_total },
          after: { quantity: qty, line_total: newLineTotal },
        },
      });

      await supabase.from("order_events").insert({
        order_id: orderId,
        actor,
        event_type: "item_quantity_change",
        payload: {
          item_id: item.id, sku: item.sku, from: item.quantity, to: qty,
          before_total: Number(item.line_total), after_total: newLineTotal,
          delta_total: newLineTotal - Number(item.line_total),
        } as any,
      });

      setEditing(false);
      toast({ title: "Item updated" });
      onUpdated();
    } catch (err: any) {
      toast({ title: "Failed to update item", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.from("order_items").delete().eq("id", item.id);
      if (error) throw error;

      // Recalculate totals
      const { data: items } = await supabase
        .from("order_items")
        .select("line_total")
        .eq("order_id", orderId);
      const newSubtotal = (items || []).reduce((sum, i) => sum + Number(i.line_total), 0);

      const { data: orderData } = await supabase
        .from("orders")
        .select("shipping_fee, discount_total")
        .eq("id", orderId)
        .single();

      const shipping = Number(orderData?.shipping_fee || 0);
      const discount = Number(orderData?.discount_total || 0);
      const normalized = normalizeOrderAmounts(newSubtotal, shipping, discount);

      await supabase
        .from("orders")
        .update({
          subtotal: normalized.subtotal,
          total: normalized.total,
        })
        .eq("id", orderId);

      await logSystemEvent({
        entityType: "order",
        entityId: orderId,
        eventType: "ORDER_ITEM_DELETE" as any,
        actorId: actor,
        payload: { item_id: item.id, sku: item.sku, title: item.title, quantity: item.quantity },
      });

      await supabase.from("order_events").insert({
        order_id: orderId,
        actor,
        event_type: "item_removed",
        payload: { item_id: item.id, sku: item.sku, title: item.title } as any,
      });

      toast({ title: "Item removed" });
      onUpdated();
    } catch (err: any) {
      toast({ title: "Failed to remove item", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="flex items-center gap-3 py-2 border-b border-border last:border-0">
      <div className="w-10 h-10 rounded border border-border overflow-hidden flex-shrink-0">
        <img src={item.image_url} alt="" className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.title}{item.is_gift && <span className="ml-1 rounded-full bg-success px-1.5 py-0.5 text-[11px] font-black text-success-foreground">🎁 საჩუქარი +1</span>}</p>
        <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
      </div>

      {editing ? (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setQty(Math.max(1, qty - 1))} disabled={saving}>
            <Minus className="w-3 h-3" />
          </Button>
          <Input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-14 h-7 text-center text-sm"
          />
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setQty(qty + 1)} disabled={saving}>
            <Plus className="w-3 h-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600" aria-label="Save quantity" onClick={handleSave} disabled={saving}>
            <Check className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(false); setQty(item.quantity); }} disabled={saving}>
            <X className="w-4 h-4" />
          </Button>
          <div className="text-xs text-right whitespace-nowrap">
            <p className="text-muted-foreground">{previewUnit.toFixed(1)} ₾/ცალი</p>
            <p className="font-bold">{previewTotal.toFixed(1)} ₾</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="text-sm text-right">
            <p>{item.quantity} × {Number(item.unit_price).toFixed(1)} ₾</p>
            <p className="font-bold">{Number(item.line_total).toFixed(1)} ₾</p>
          </div>
          {canEdit && !item.is_gift && (
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Edit quantity" onClick={() => setEditing(true)}>
                <Pencil className="w-3 h-3" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={handleDelete}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EditableItemRow;
