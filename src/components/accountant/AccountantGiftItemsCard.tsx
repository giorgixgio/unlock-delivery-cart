import { useCallback, useEffect, useState } from "react";
import { Gift, Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

interface GiftItemRow {
  code: string;
  display_title: string;
  unit_value: number;
  is_active: boolean;
  updated_at: string;
}

interface DraftState {
  unit_value: string;
  display_title: string;
  is_active: boolean;
}

interface Props {
  onChanged: () => void;
}

const AccountantGiftItemsCard = ({ onChanged }: Props) => {
  const { isAdmin } = useAdminAuth();
  const [items, setItems] = useState<GiftItemRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [loading, setLoading] = useState(true);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("accountant_list_gift_items");
    if (error) {
      toast.error(error.message || "Failed to load gift items");
      setLoading(false);
      return;
    }
    const list = (data as unknown as GiftItemRow[]) ?? [];
    setItems(list);
    const nextDrafts: Record<string, DraftState> = {};
    for (const item of list) {
      nextDrafts[item.code] = {
        unit_value: String(Number(item.unit_value ?? 0)),
        display_title: item.display_title,
        is_active: item.is_active,
      };
    }
    setDrafts(nextDrafts);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleSave = async (item: GiftItemRow) => {
    const draft = drafts[item.code];
    if (!draft) return;
    const rawVal = draft.unit_value.trim().replace(",", ".");
    const parsed = Number(rawVal);
    if (rawVal === "" || !Number.isFinite(parsed) || parsed < 0) {
      toast.error("Unit value must be 0 or greater");
      return;
    }
    if (isAdmin && !draft.display_title.trim()) {
      toast.error("Title cannot be empty");
      return;
    }

    setSavingCode(item.code);
    const payload: {
      p_code: string;
      p_unit_value: number;
      p_display_title?: string;
      p_is_active?: boolean;
    } = {
      p_code: item.code,
      p_unit_value: Math.round(parsed * 100) / 100,
    };
    if (isAdmin) {
      payload.p_display_title = draft.display_title.trim();
      payload.p_is_active = draft.is_active;
    }

    const { data, error } = await supabase.rpc("accountant_update_gift_item", payload);
    setSavingCode(null);
    if (error) {
      toast.error(error.message || "Failed to save gift item");
      return;
    }
    const updated = data as unknown as GiftItemRow;
    setItems((prev) => prev.map((r) => (r.code === item.code ? updated : r)));
    setDrafts((prev) => ({
      ...prev,
      [item.code]: {
        unit_value: String(Number(updated.unit_value ?? 0)),
        display_title: updated.display_title,
        is_active: updated.is_active,
      },
    }));
    toast.success(`Saved ${item.code} (${Number(updated.unit_value).toFixed(2)} ₾)`);
    onChanged();
  };

  if (loading && items.length === 0) {
    return null;
  }

  return (
    <div className="bg-card border border-border rounded-lg p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Gift className="w-3.5 h-3.5 text-muted-foreground" />
          <span>Gift items</span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          Deducted from paid items on each order · reports recalculate live
        </span>
      </div>

      <div className="divide-y divide-border">
        {items.map((item) => {
          const draft = drafts[item.code] ?? {
            unit_value: String(item.unit_value),
            display_title: item.display_title,
            is_active: item.is_active,
          };
          const dirty =
            Number(draft.unit_value.trim().replace(",", ".")) !== Number(item.unit_value) ||
            (isAdmin &&
              (draft.display_title.trim() !== item.display_title || draft.is_active !== item.is_active));
          const saving = savingCode === item.code;

          return (
            <div key={item.code} className="pt-2 first:pt-0 flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted text-foreground">
                {item.code}
              </span>

              {isAdmin ? (
                <Input
                  aria-label={`Title for ${item.code}`}
                  value={draft.display_title}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [item.code]: { ...draft, display_title: e.target.value },
                    }))
                  }
                  className="h-8 text-xs flex-1 min-w-[180px]"
                />
              ) : (
                <span className="text-xs text-foreground flex-1 min-w-[160px]">{item.display_title}</span>
              )}

              <div className="flex items-center gap-1.5">
                <label htmlFor={`gift-val-${item.code}`} className="text-[11px] text-muted-foreground whitespace-nowrap">
                  Unit value (₾)
                </label>
                <Input
                  id={`gift-val-${item.code}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={draft.unit_value}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [item.code]: { ...draft, unit_value: e.target.value },
                    }))
                  }
                  className="h-8 w-24 text-xs tabular-nums text-right"
                />
              </div>

              {isAdmin && (
                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                  <Switch
                    checked={draft.is_active}
                    onCheckedChange={(checked) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.code]: { ...draft, is_active: checked },
                      }))
                    }
                    aria-label={`Active status for ${item.code}`}
                  />
                  <span>Active</span>
                </label>
              )}

              <Button
                type="button"
                size="sm"
                variant={dirty ? "default" : "outline"}
                disabled={saving || !dirty}
                onClick={() => void handleSave(item)}
                className="h-8 px-2.5 text-xs"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
                {saving ? "" : "Save"}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AccountantGiftItemsCard;