import SmsNameEditor from "@/components/admin/SmsNameEditor";
import { useState, useMemo, useCallback, useEffect, lazy, Suspense } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useProducts } from "@/hooks/useProducts";
import { setStockOverride, getStockOverrides } from "@/lib/stockOverrideStore";
import { Product } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Loader2, Package, Upload, Download, Check, X, Pencil, AlertTriangle, ImageIcon, Link2, RefreshCw, ArrowRight, Images, Plus, Zap, Info, ArrowDown, Lock, Eye, Star,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import * as XLSX from "xlsx";

import NewProductModal from "@/components/admin/NewProductModal";
import { clearProductsCache } from "@/hooks/useProducts";
import StockAdjustModal from "@/components/admin/StockAdjustModal";
import { fetchStockQuantities, fetchReservedQuantities, fetchPendingQuantities } from "@/lib/stockService";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import ToggleStore from "@/components/admin/ToggleStore";
import { useStore } from "@/contexts/StoreContext";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCourierDataset } from "@/hooks/useCourierDataset";
import { recoveryBySku, type SkuRecovery, type RecoveryBucket } from "@/lib/courierRecovery";
const ProductReviewManager = lazy(() => import('@/components/admin/ProductReviewManager'));

interface VariantRow {
  productId: string;
  title: string;
  variantTitle: string;
  sku: string;
  binLocation: string;
  price: number;
  compareAtPrice: number | null;
  available: boolean;
  isPriorityImpulse: boolean;
  vendor: string;
  category: string;
  tags: string[];
  image: string;
  handle: string;
  warehouse: string;
  // Conflict flag from bulk update
  skuConflict?: { reason: string; oldSku: string; newSku: string; timestamp: string };
}

function productsToVariantRows(products: Product[]): VariantRow[] {
  return products.map((p) => ({
    productId: p.id,
    title: p.title,
    variantTitle: "",
    sku: p.sku,
    binLocation: p.binLocation || "",
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    available: p.available,
    isPriorityImpulse: p.isPriorityImpulse,
    vendor: p.vendor,
    category: p.category,
    tags: p.tags,
    image: p.image,
    handle: p.handle,
    warehouse: p.warehouse || "B",
  }));
}

// Generate a fake compare-at price (2-3x) for products missing one
function getDisplayCompareAtPrice(price: number, compareAtPrice: number | null): number | null {
  if (compareAtPrice && compareAtPrice > price) return compareAtPrice;
  // Generate 2-3x multiplier based on price for consistency
  const multiplier = 2 + (price % 10) / 10; // 2.0 - 2.9x
  return Math.round(price * multiplier * 10) / 10;
}

function looksLikeSku(query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed) return false;
  const digitRatio = (trimmed.match(/\d/g) || []).length / trimmed.length;
  if (digitRatio > 0.5) return true;
  if (!trimmed.includes(" ") && trimmed.length >= 5) return true;
  return false;
}

const PAGE_SIZE = 50;

// Persist conflict flags in localStorage
const CONFLICT_STORAGE_KEY = "bigmart-sku-conflicts";

function loadConflicts(): Record<string, VariantRow["skuConflict"]> {
  try {
    return JSON.parse(localStorage.getItem(CONFLICT_STORAGE_KEY) || "{}");
  } catch { return {}; }
}

function saveConflicts(conflicts: Record<string, VariantRow["skuConflict"]>) {
  localStorage.setItem(CONFLICT_STORAGE_KEY, JSON.stringify(conflicts));
}

const SyncButton = () => {
  const [syncing, setSyncing] = useState(false);
  const { toast } = useToast();

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke("sync-products");
      if (error) throw error;
      if (data?.success) {
        toast({ title: `Synced ${data.upserted} products from Shopify` });
        // Clear cache so useProducts refetches
        clearProductsCache();
        window.location.reload();
      } else {
        toast({ title: "Sync failed", description: data?.error || "Unknown error", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Sync failed", description: err.message, variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Button onClick={handleSync} disabled={syncing} variant="outline" className="gap-2">
      <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
      {syncing ? "Syncing..." : "Sync from Shopify"}
    </Button>
  );
};

const ClassifyButton = () => {
  const [running, setRunning] = useState(false);
  const { toast } = useToast();

  const handleClassify = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("classify-product-categories", {
        body: { limit: 50, only_uncategorized: true },
      });
      if (error) throw error;
      if (data?.success) {
        toast({ title: `Classified ${data.processed} products`, description: `${data.assigned} category assignments saved` });
        clearProductsCache();
        window.location.reload();
      } else {
        toast({ title: "Classification failed", description: data?.error || "Unknown error", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Classification failed", description: err.message, variant: "destructive" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Button onClick={handleClassify} disabled={running} variant="outline" className="gap-2">
      <RefreshCw className={`w-4 h-4 ${running ? "animate-spin" : ""}`} />
      {running ? "Classifying..." : "AI categorize (50)"}
    </Button>
  );
};

/** Compact courier-return badge with an order/tracking breakdown on hover. */
const ReturnCell = ({
  value, sub, tone, rec, buckets, emptyLabel = "—",
}: {
  value: number;
  sub?: React.ReactNode;
  tone: "green" | "amber" | "muted";
  rec?: SkuRecovery;
  buckets: RecoveryBucket[];
  emptyLabel?: string;
}) => {
  const cls =
    tone === "green" ? "bg-emerald-100 text-emerald-800"
    : tone === "amber" ? "bg-amber-100 text-amber-800"
    : "bg-muted text-muted-foreground";

  if (!rec || value === 0) {
    return <span className="text-xs text-muted-foreground/50">{emptyLabel}</span>;
  }

  const details = rec.details.filter((d) => buckets.includes(d.bucket));
  const shown = details.slice(0, 15);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="inline-flex flex-col items-start gap-0.5 cursor-default">
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}`}>{value}</span>
          {sub}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-[320px]">
        <div className="space-y-0.5 text-[11px]">
          {shown.map((d, i) => (
            <div key={`${d.tracking}-${i}`} className="flex justify-between gap-3">
              <span className="font-mono">{d.orderNumber || d.tracking}</span>
              <span className="text-muted-foreground truncate max-w-[150px]">{d.status || "—"}</span>
              <span className="font-bold">{d.units}</span>
            </div>
          ))}
          {details.length > shown.length && (
            <div className="pt-1 text-muted-foreground">+{details.length - shown.length} more</div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
};

const AdminProducts = () => {
  const { data: products, isLoading } = useProducts({ fresh: true });
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [reservedMap, setReservedMap] = useState<Record<string, number>>({});
  const [pendingMap, setPendingMap] = useState<Record<string, number>>({});
  const [stockTarget, setStockTarget] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    let alive = true;
    // Load each independently so stock shows immediately, even if the slower
    // reserved/pending sums take longer or fail.
    fetchStockQuantities().then(m => { if (alive) setStockMap(m); }).catch(console.error);
    fetchReservedQuantities().then(m => { if (alive) setReservedMap(m); }).catch(console.error);
    fetchPendingQuantities().then(m => { if (alive) setPendingMap(m); }).catch(console.error);
    return () => { alive = false; };
  }, []);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { role } = useAdminAuth();
  const [reviewProduct, setReviewProduct] = useState<VariantRow | null>(null);
  const { data: reviewCounts = [] } = useQuery({
    queryKey: ['product-photo-review-counts'], enabled: role === 'admin', staleTime: 60_000,
    queryFn: async () => { const { data, error } = await supabase.rpc('product_photo_review_counts'); if (error) throw error; return data ?? []; },
  });
  const reviewCountMap = useMemo(() => new Map(reviewCounts.map(row => [row.product_id, row.review_count])), [reviewCounts]);
  const { activeStore } = useStore();
  const isWarehouse = role === "warehouse";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [editSkuValue, setEditSkuValue] = useState("");
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = useState("");
  const [editingCompare, setEditingCompare] = useState<string | null>(null);
  const [editCompareValue, setEditCompareValue] = useState("");
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState("");
  const [imageManagerProduct, setImageManagerProduct] = useState<VariantRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [bulkData, setBulkData] = useState<BulkRow[] | null>(null);
  const [bulkFileName, setBulkFileName] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [showOOS, setShowOOS] = useState(false);

  // ---- Courier returns (shared calculation with the Courier > Restock page) ----
  const { data: courierDs, isLoading: courierLoading } = useCourierDataset();
  const [recFrom, setRecFrom] = useState("");
  const [recTo, setRecTo] = useState("");
  const [recSort, setRecSort] = useState<null | "received" | "onway">(null);

  const recMap = useMemo(
    () => recoveryBySku(courierDs, { from: recFrom || undefined, to: recTo || undefined }),
    [courierDs, recFrom, recTo],
  );

  const [skuConflicts, setSkuConflicts] = useState<Record<string, VariantRow["skuConflict"]>>(loadConflicts);

  // SKU reassignment state
  const [reassignSku, setReassignSku] = useState<{ sku: string; fromProductId: string; fromTitle: string } | null>(null);
  const [reassignSearch, setReassignSearch] = useState("");
  const [reassigning, setReassigning] = useState(false);

  // Apply an in-place update to the cached products list so edits show
  // instantly without a hard reload (which is what was causing edits to
  // "sometimes not update").
  const patchProductCache = useCallback((productId: string, patch: Partial<Product>) => {
    clearProductsCache();
    queryClient.setQueryData<Product[] | undefined>(["bigmart-products"], (prev) =>
      prev ? prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)) : prev
    );
    queryClient.invalidateQueries({ queryKey: ["bigmart-products"] });
  }, [queryClient]);

  const refreshProducts = () => {
    clearProductsCache();
    queryClient.invalidateQueries({ queryKey: ["bigmart-products"] });
  };

  const handleToggleStock = async (productId: string, currentlyAvailable: boolean) => {
    await setStockOverride(productId, !currentlyAvailable);
    toast({ title: !currentlyAvailable ? "Marked as In Stock" : "Marked as Out of Stock" });
  };

  // Priority impulse flag — pushes the product to the top of the bundle grid.
  const handleTogglePriority = async (productId: string, current: boolean) => {
    const { error } = await supabase
      .from("products")
      .update({ is_priority_impulse: !current } as any)
      .eq("id", productId);
    if (error) {
      toast({ title: "Failed to update", description: error.message, variant: "destructive" });
      return;
    }
    clearProductsCache();
    queryClient.setQueryData<Product[] | undefined>(["bigmart-products"], (prev) =>
      prev ? prev.map((p) => (p.id === productId ? { ...p, isPriorityImpulse: !current } : p)) : prev,
    );
    queryClient.invalidateQueries({ queryKey: ["bigmart-products"] });
    toast({ title: !current ? "Marked as Priority Impulse" : "Removed from Priority Impulse" });
  };

  const oosCount = useMemo(() => Object.values(getStockOverrides()).filter(v => v === false).length, [products]);

  const allRows = useMemo(() => {
    const rows = productsToVariantRows(products || []);
    // Attach conflict flags
    return rows.filter((r) => activeStore === "ALL" || r.warehouse === activeStore).map(r => ({
      ...r,
      skuConflict: skuConflicts[r.productId],
    }));
  }, [products, skuConflicts, activeStore]);

  const oosRows = useMemo(() => allRows.filter(r => !r.available), [allRows]);

  // Base pool for every tab except "Out of Stock": hides OOS items unless the
  // checkbox is ticked.
  const baseRows = useMemo(
    () => (showOOS ? allRows : allRows.filter(r => r.available)),
    [allRows, showOOS]
  );

  const conflictRows = useMemo(() => baseRows.filter(r => r.skuConflict), [baseRows]);

  // Products already touched by the warehouse verification process
  // (locked SKU, confirmed by a packer scan, or resolved from the queue).
  const { data: verifiedIds } = useQuery({
    queryKey: ["verified-product-ids"],
    queryFn: async () => {
      const ids = new Set<string>();
      const [locked, scans, resolved] = await Promise.all([
        supabase.from("products").select("id").eq("sku_locked", true),
        supabase.from("product_scan_history").select("confirmed_product_id,matched_product_id,status"),
        supabase.from("unidentified_items").select("resolved_product_id").not("resolved_product_id", "is", null),
      ]);
      (locked.data || []).forEach((r: any) => ids.add(r.id));
      (scans.data || []).forEach((r: any) => {
        if (r.confirmed_product_id) ids.add(r.confirmed_product_id);
        else if (r.matched_product_id && r.status === "confirmed") ids.add(r.matched_product_id);
      });
      (resolved.data || []).forEach((r: any) => r.resolved_product_id && ids.add(r.resolved_product_id));
      return Array.from(ids);
    },
    staleTime: 60_000,
  });

  // A product only counts as verified if it also holds a REAL sku:
  // blank SKUs (cleared duplicates) and auto-assigned 1000+ placeholders
  // (given to duplicate losers) are not physically verified.
  const hasRealSku = (s: string) => {
    const v = (s || "").trim();
    if (!v || v === "-") return false;
    return !/^1\d{3,}$/.test(v);
  };

  const isVerified = useMemo(() => {
    const set = new Set(verifiedIds || []);
    return (r: { productId: string; sku: string }) => set.has(r.productId) && hasRealSku(r.sku);
  }, [verifiedIds]);

  const unverifiedRows = useMemo(() => baseRows.filter(r => !isVerified(r)), [baseRows, isVerified]);

  const verifiedRows = useMemo(() => baseRows.filter(r => isVerified(r)), [baseRows, isVerified]);


  // SKU-first search
  const filtered = useMemo(() => {
    const source = activeTab === "conflicts" ? conflictRows
      : activeTab === "oos" ? oosRows
      : activeTab === "unverified" ? unverifiedRows
      : activeTab === "verified" ? verifiedRows
      : baseRows;

    const q = search.trim().toLowerCase();

    const searched = !q ? source
      : (() => {
          if (looksLikeSku(q)) {
            const exact = source.filter((r) => r.sku.toLowerCase() === q);
            if (exact.length > 0) return exact;
            const partial = source.filter((r) => r.sku.toLowerCase().includes(q));
            if (partial.length > 0) return partial;
          }
          return source.filter(
            (r) =>
              r.title.toLowerCase().includes(q) ||
              r.sku.toLowerCase().includes(q) ||
              r.vendor.toLowerCase().includes(q)
          );
        })();

    if (!recSort) return searched;
    const val = (sku: string) => {
      const r = recMap.get(sku);
      if (!r) return 0;
      return recSort === "received" ? r.collectedUnits : r.inTransitUnits + r.notRegisteredUnits;
    };
    return [...searched].sort((a, b) => val(b.sku) - val(a.sku));
  }, [baseRows, conflictRows, oosRows, unverifiedRows, verifiedRows, search, activeTab, recSort, recMap]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  // This summary intentionally adds the exact cells rendered on the current
  // page. Using the whole courier map here made the headline include hidden
  // stores, hidden out-of-stock products and products on other pages.
  const visibleRecoveryTotals = useMemo(() => {
    return pageRows.reduce(
      (totals, row) => {
        const rec = recMap.get(row.sku);
        if (!rec) return totals;
        totals.collectedUnits += rec.collectedUnits;
        totals.inTransitUnits += rec.inTransitUnits;
        totals.notRegisteredUnits += rec.notRegisteredUnits;
        totals.inProgressUnits += rec.inProgressUnits;
        return totals;
      },
      { collectedUnits: 0, inTransitUnits: 0, notRegisteredUnits: 0, inProgressUnits: 0 },
    );
  }, [pageRows, recMap]);

  const handleSkuEdit = (productId: string, currentSku: string) => {
    setEditingSku(productId);
    setEditSkuValue(currentSku);
  };

  const handlePriceSave = async () => {
    const val = parseFloat(editPriceValue);
    if (isNaN(val) || val < 0) {
      toast({ title: "Invalid price", variant: "destructive" });
      return;
    }
    const targetId = editingPrice!;
    const { error } = await supabase.from("products").update({ price: val }).eq("id", targetId);
    if (error) {
      toast({ title: "Failed to update price", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Price updated" });
    setEditingPrice(null);
    patchProductCache(targetId, { price: val });
  };

  const handleCompareSave = async () => {
    const trimmed = editCompareValue.trim();
    const val = trimmed === "" ? null : parseFloat(trimmed);
    if (val !== null && (isNaN(val) || val < 0)) {
      toast({ title: "Invalid compare price", variant: "destructive" });
      return;
    }
    const targetId = editingCompare!;
    const { error } = await supabase.from("products").update({ compare_at_price: val }).eq("id", targetId);
    if (error) {
      toast({ title: "Failed to update compare price", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Compare price updated" });
    setEditingCompare(null);
    patchProductCache(targetId, { compareAtPrice: val });
  };

  const handleSkuSave = async () => {
    const trimmed = editSkuValue.trim();
    if (!trimmed) {
      toast({ title: "SKU cannot be empty", variant: "destructive" });
      return;
    }
    const duplicate = allRows.find((r) => r.sku.toLowerCase() === trimmed.toLowerCase() && r.productId !== editingSku);
    if (duplicate) {
      toast({ title: "Duplicate SKU", description: `SKU "${trimmed}" already exists on "${duplicate.title}"`, variant: "destructive" });
      return;
    }
    const targetId = editingSku!;
    const { error } = await supabase.from("products").update({ sku: trimmed }).eq("id", targetId);
    if (error) {
      toast({ title: "Failed to update SKU", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "SKU updated" });
    setEditingSku(null);
    patchProductCache(targetId, { sku: trimmed });
  };

  // Title edit — handle stays unchanged so URLs don't break
  const handleTitleSave = async () => {
    const trimmed = editTitleValue.trim();
    if (!trimmed) {
      toast({ title: "Title cannot be empty", variant: "destructive" });
      return;
    }
    const targetId = editingTitle!;
    const { error } = await supabase
      .from("products")
      .update({ title: trimmed })
      .eq("id", targetId);
    if (error) {
      toast({ title: "Failed to update title", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Title updated", description: "Product URL/handle unchanged" });
    setEditingTitle(null);
    patchProductCache(targetId, { title: trimmed });
  };

  // Bulk CSV upload
  interface BulkRow {
    rowNum: number;
    oldSku: string;
    newSku: string;
    status: "matched" | "already_applied" | "not_found" | "duplicate_old" | "duplicate_new" | "conflict" | "empty";
    matchedProductId?: string;
    matchedTitle?: string;
    error?: string;
    conflictProduct?: string;
  }

  const handleBulkFile = useCallback(async (file: File) => {
    setBulkFileName(file.name);
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

    if (rows.length < 2) {
      toast({ title: "File must have header + data rows", variant: "destructive" });
      return;
    }

    const header = rows[0].map((h: any) => String(h).trim().toLowerCase());
    const oldSkuIdx = header.findIndex((h: string) => h === "old_sku" || h === "oldsku" || h === "old sku");
    const newSkuIdx = header.findIndex((h: string) => h === "new_sku" || h === "newsku" || h === "new sku");

    if (oldSkuIdx === -1 || newSkuIdx === -1) {
      toast({ title: "File must have 'old_sku' and 'new_sku' columns", variant: "destructive" });
      return;
    }

    const dataRows = rows.slice(1).filter((row) => {
      const old = String(row[oldSkuIdx] || "").trim();
      const nw = String(row[newSkuIdx] || "").trim();
      return old || nw;
    });

    const skuMap = new Map<string, VariantRow>();
    allRows.forEach((r) => skuMap.set(r.sku.toLowerCase(), r));

    const oldSkuSet = new Set(
      dataRows.map((r) => String(r[oldSkuIdx] || "").trim().toLowerCase()).filter(Boolean)
    );

    const oldSkuCounts = new Map<string, number>();
    const newSkuCounts = new Map<string, number>();
    dataRows.forEach((row) => {
      const old = String(row[oldSkuIdx] || "").trim().toLowerCase();
      const nw = String(row[newSkuIdx] || "").trim().toLowerCase();
      if (old) oldSkuCounts.set(old, (oldSkuCounts.get(old) || 0) + 1);
      if (nw) newSkuCounts.set(nw, (newSkuCounts.get(nw) || 0) + 1);
    });

    const parsed: BulkRow[] = dataRows.map((row, i) => {
      const oldSku = String(row[oldSkuIdx] || "").trim();
      const newSku = String(row[newSkuIdx] || "").trim();

      if (!oldSku || !newSku) {
        return { rowNum: i + 2, oldSku, newSku, status: "empty" as const, error: "Empty cell" };
      }

      if ((oldSkuCounts.get(oldSku.toLowerCase()) || 0) > 1) {
        return { rowNum: i + 2, oldSku, newSku, status: "duplicate_old" as const, error: "Duplicate old_sku in file" };
      }

      if ((newSkuCounts.get(newSku.toLowerCase()) || 0) > 1) {
        return { rowNum: i + 2, oldSku, newSku, status: "duplicate_new" as const, error: "Duplicate new_sku in file" };
      }

      const match = skuMap.get(oldSku.toLowerCase());
      if (!match) {
        const existingNew = skuMap.get(newSku.toLowerCase());
        if (existingNew) {
          return {
            rowNum: i + 2,
            oldSku,
            newSku,
            status: "already_applied" as const,
            matchedProductId: existingNew.productId,
            matchedTitle: existingNew.title,
            error: "Already applied earlier (new_sku is already assigned)",
          };
        }
        return { rowNum: i + 2, oldSku, newSku, status: "not_found" as const, error: "old_sku not found in catalog" };
      }

      // Conflict means new_sku is already occupied outside this file's swap set → block it
      const conflict = skuMap.get(newSku.toLowerCase());
      if (conflict && conflict.productId !== match.productId) {
        if (!oldSkuSet.has(newSku.toLowerCase())) {
          return {
            rowNum: i + 2, oldSku, newSku, status: "conflict" as const,
            matchedProductId: match.productId, matchedTitle: match.title,
            conflictProduct: conflict.title,
            error: `new_sku "${newSku}" already used by "${conflict.title}"`
          };
        }
      }

      if (match.sku.toLowerCase() === newSku.toLowerCase()) {
        return {
          rowNum: i + 2,
          oldSku,
          newSku,
          status: "already_applied" as const,
          matchedProductId: match.productId,
          matchedTitle: match.title,
          error: "No change needed (SKU already equals new_sku)",
        };
      }

      return { rowNum: i + 2, oldSku, newSku, status: "matched" as const, matchedProductId: match.productId, matchedTitle: match.title };
    });

    setBulkData(parsed);
  }, [allRows, toast]);

  // Only clean matches are applied. Conflicts are blocked and require manual resolution.
  const bulkApplicable = bulkData?.filter((r) => r.status === "matched") || [];
  const bulkErrors = bulkData?.filter((r) => r.status !== "matched") || [];
  const bulkMatched = bulkApplicable.length;
  const bulkConflictCount = bulkData?.filter((r) => r.status === "conflict").length || 0;

  const [bulkApplying, setBulkApplying] = useState(false);

  const handleBulkApply = async () => {
    setBulkApplying(true);
    try {

      // Apply updates in 2 phases to avoid unique-SKU collision issues (swaps/cycles)
      const rowsToUpdate = bulkApplicable
        .filter((r): r is BulkRow & { matchedProductId: string } => !!r.matchedProductId)
        .map((r, idx) => ({
          productId: r.matchedProductId,
          newSku: r.newSku,
          tempSku: `__tmp_sku_${Date.now()}_${idx}`,
        }));

      let updated = 0;
      let failed = 0;

      // Phase 1: move all target rows to temporary SKUs
      const phase1Results = await Promise.all(
        rowsToUpdate.map(async (row) => {
          const { error } = await supabase
            .from("products")
            .update({ sku: row.tempSku })
            .eq("id", row.productId);
          return { row, error };
        })
      );

      const phase1Success = phase1Results.filter((r) => !r.error).map((r) => r.row);
      failed += phase1Results.filter((r) => !!r.error).length;

      // Phase 2: assign final SKUs
      const phase2Results = await Promise.all(
        phase1Success.map(async (row) => {
          const { error } = await supabase
            .from("products")
            .update({ sku: row.newSku })
            .eq("id", row.productId);
          return { row, error };
        })
      );

      updated += phase2Results.filter((r) => !r.error).length;
      failed += phase2Results.filter((r) => !!r.error).length;

      // Clear cache
      clearProductsCache();

      toast({
        title: `${updated} SKUs updated in database${failed > 0 ? `, ${failed} failed` : ""}`,
        description: bulkConflictCount > 0 ? `${bulkConflictCount} conflicting rows were blocked and not applied.` : undefined,
      });
      setBulkOpen(false);
      setBulkData(null);
    } catch (err: any) {
      toast({ title: "Bulk update failed", description: err.message, variant: "destructive" });
    } finally {
      setBulkApplying(false);
    }
  };

  const handleClearConflict = (productId: string) => {
    const newConflicts = { ...skuConflicts };
    delete newConflicts[productId];
    setSkuConflicts(newConflicts);
    saveConflicts(newConflicts);
    toast({ title: "Conflict resolved" });
  };

  const handleClearAllConflicts = () => {
    setSkuConflicts({});
    saveConflicts({});
    toast({ title: "All conflicts cleared" });
  };

  // SKU reassignment: remove from source, assign to target (2-phase for unique constraint)
  const handleReassignSku = async (targetProductId: string) => {
    if (!reassignSku) return;
    setReassigning(true);
    try {
      const { sku, fromProductId } = reassignSku;
      // Phase 1: clear SKU from source product
      const { error: e1 } = await supabase.from("products").update({ sku: "" }).eq("id", fromProductId);
      if (e1) throw e1;
      // Phase 2: assign SKU to target product
      const { error: e2 } = await supabase.from("products").update({ sku }).eq("id", targetProductId);
      if (e2) {
        // Rollback phase 1
        await supabase.from("products").update({ sku }).eq("id", fromProductId);
        throw e2;
      }
      clearProductsCache();
      toast({ title: `SKU "${sku}" moved successfully` });
      setReassignSku(null);
    } catch (err: any) {
      toast({ title: "Failed to reassign SKU", description: err.message, variant: "destructive" });
    } finally {
      setReassigning(false);
    }
  };

  const reassignFilteredProducts = useMemo(() => {
    if (!reassignSku) return [];
    const q = reassignSearch.trim().toLowerCase();
    if (!q) return [];
    return allRows
      .filter(r => r.productId !== reassignSku.fromProductId)
      .filter(r =>
        r.title.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.vendor.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [reassignSku, reassignSearch, allRows]);

  const handleDownloadReport = () => {
    if (!bulkData) return;
    const reportData = bulkData.map((r) => ({
      "Row": r.rowNum,
      "Old SKU": r.oldSku,
      "New SKU": r.newSku,
      "Status": r.status,
      "Product": r.matchedTitle || "",
      "Error": r.error || "",
    }));
    const ws = XLSX.utils.json_to_sheet(reportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SKU Update Report");
    XLSX.writeFile(wb, `sku_update_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const statusColors: Record<string, string> = {
    matched: "bg-emerald-100 text-emerald-800",
    already_applied: "bg-blue-100 text-blue-800",
    not_found: "bg-red-100 text-red-800",
    duplicate_old: "bg-amber-100 text-amber-800",
    duplicate_new: "bg-amber-100 text-amber-800",
    conflict: "bg-orange-100 text-orange-800",
    empty: "bg-gray-100 text-gray-600",
  };

  const renderProductTable = (rows: VariantRow[]) => (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
         <thead className="bg-muted/50">
          <tr>
            <th className="text-left px-3 py-3 font-bold w-14">Image</th>
            <th className="text-left px-3 py-3 font-bold">Product</th>
            <th className="text-left px-3 py-3 font-bold w-8"></th>
            <th className="text-left px-3 py-3 font-bold">SKU</th>
            <th className="text-left px-3 py-3 font-bold">Bin</th>
            <th className="text-left px-3 py-3 font-bold">Price</th>
            <th className="text-left px-3 py-3 font-bold">Compare</th>
            <th className="text-left px-3 py-3 font-bold">Stock</th>
            <th className="text-left px-3 py-3 font-bold">
              <button
                className="inline-flex items-center gap-1 hover:text-emerald-700"
                onClick={() => setRecSort(recSort === "received" ? null : "received")}
                title="დახარისხება მიღებულის მიხედვით"
              >
                დაბრუნებით მიღებული
                {recSort === "received" && <ArrowDown className="w-3 h-3" />}
              </button>
            </th>
            <th className="text-left px-3 py-3 font-bold">
              <button
                className="inline-flex items-center gap-1 hover:text-amber-700"
                onClick={() => setRecSort(recSort === "onway" ? null : "onway")}
                title="დახარისხება მოსალოდნელის მიხედვით"
              >
                მოსალოდნელი დაბრუნება
                {recSort === "onway" && <ArrowDown className="w-3 h-3" />}
              </button>
            </th>
            <th className="text-left px-3 py-3 font-bold text-muted-foreground">პროცესში</th>
            <th className="text-left px-3 py-3 font-bold" title="ფილიალიდან გაცემული დაბრუნებები — მხოლოდ ინფორმაცია, მარაგი ავტომატურად არ იცვლება">თაროზე დასაბრუნებელი</th>
            <th className="text-left px-3 py-3 font-bold">Status</th>
            <th className="text-left px-3 py-3 font-bold">Priority</th>
            <th className="text-left px-3 py-3 font-bold">Vendor</th>
            <th className="text-left px-3 py-3 font-bold">Category</th>
            {activeTab === "conflicts" && <th className="text-left px-3 py-3 font-bold">Conflict Details</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const displayCompare = getDisplayCompareAtPrice(row.price, row.compareAtPrice);
            const rec = recMap.get(row.sku);
            const hasRealCompare = row.compareAtPrice && row.compareAtPrice > row.price;
            return (
              <tr key={row.productId} className={`border-t border-border hover:bg-muted/30 transition-colors ${row.skuConflict ? "bg-orange-50/50" : ""}`}>
                <td className="px-3 py-2">
                  <button
                    className="relative w-12 h-12 rounded-md border border-border overflow-hidden bg-muted/30 flex items-center justify-center group/img"
                    title="Edit product"
                    onClick={() => setImageManagerProduct(row)}
                  >
                    {row.image && row.image !== "/placeholder.svg" ? (
                      <img src={row.image} alt="" className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-muted-foreground/50" />
                    )}
                    <span className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                      <Images className="w-4 h-4" />
                    </span>
                  </button>
                </td>
                <td className="px-3 py-2">
                  {editingTitle === row.productId ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editTitleValue}
                        onChange={(e) => setEditTitleValue(e.target.value)}
                        className="h-8 text-sm w-[260px]"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === "Enter") handleTitleSave(); if (e.key === "Escape") setEditingTitle(null); }}
                      />
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-emerald-600" onClick={handleTitleSave}>
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingTitle(null)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1 group">
                      <p className="font-medium text-sm line-clamp-2 max-w-[220px]">{row.title}</p>
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 mt-0.5"
                        title="Edit title (URL stays the same)"
                        onClick={() => { setEditingTitle(row.productId); setEditTitleValue(row.title); }}
                      >
                        <Pencil className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  )}
                  <SmsNameEditor productId={row.productId} />
                  {role === 'admin' && <Button variant="ghost" size="sm" className="mt-1 gap-1.5 h-9" title="Product reviews" aria-label={`Reviews ${row.sku}`} onClick={() => setReviewProduct(row)}><Star className="w-4 h-4"/><span className="text-xs font-bold">{reviewCountMap.get(row.productId) ?? 0}</span></Button>}
                  {row.skuConflict && activeTab !== "conflicts" && (
                    <Badge variant="destructive" className="mt-1 text-[10px] gap-1">
                      <AlertTriangle className="w-3 h-3" /> SKU Conflict
                    </Badge>
                  )}
                  {isVerified(row) && (
                    <Badge variant="outline" className="mt-1 text-[10px] gap-1 bg-emerald-50 text-emerald-700 border-emerald-200">
                      <Check className="w-3 h-3" /> Verified
                    </Badge>
                  )}
                </td>
                <td className="px-1 py-2">
                  <button
                    className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    title="Copy landing page link"
                    onClick={() => {
                      const url = `${window.location.origin}/p/${row.handle || row.productId}`;
                      navigator.clipboard.writeText(url);
                      toast({ title: "Link copied!", description: url });
                    }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>
                </td>
                <td className="px-3 py-2">
                  {editingSku === row.productId ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editSkuValue}
                        onChange={(e) => setEditSkuValue(e.target.value)}
                        className="h-7 w-28 text-xs font-mono"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === "Enter") handleSkuSave(); if (e.key === "Escape") setEditingSku(null); }}
                      />
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-emerald-600" onClick={handleSkuSave}>
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingSku(null)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 group">
                      <span className="font-mono text-xs">{row.sku || "—"}</span>
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                        onClick={() => handleSkuEdit(row.productId, row.sku)}
                      >
                        <Pencil className="w-3 h-3 text-muted-foreground" />
                      </button>
                      {row.sku && (
                        <button
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:bg-destructive/10 rounded"
                          title="Move this SKU to another product"
                          onClick={() => {
                            setReassignSku({ sku: row.sku, fromProductId: row.productId, fromTitle: row.title });
                            setReassignSearch("");
                          }}
                        >
                          <ArrowRight className="w-3 h-3 text-destructive" />
                        </button>
                      )}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2">
                  <span className="font-mono text-xs">{row.binLocation || "—"}</span>
                </td>
                <td className="px-3 py-2 font-medium">
                  {editingPrice === row.productId ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editPriceValue}
                        onChange={(e) => setEditPriceValue(e.target.value)}
                        className="h-7 w-20 text-xs font-mono"
                        type="number"
                        step="0.1"
                        min="0"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === "Enter") handlePriceSave(); if (e.key === "Escape") setEditingPrice(null); }}
                      />
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-emerald-600" onClick={handlePriceSave}>
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingPrice(null)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 group">
                      <span>{row.price.toFixed(1)} ₾</span>
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                        onClick={() => { setEditingPrice(row.productId); setEditPriceValue(String(row.price)); }}
                      >
                        <Pencil className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2">
                  {editingCompare === row.productId ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editCompareValue}
                        onChange={(e) => setEditCompareValue(e.target.value)}
                        className="h-7 w-20 text-xs font-mono"
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="empty = none"
                        autoFocus
                        onKeyDown={(e) => { if (e.key === "Enter") handleCompareSave(); if (e.key === "Escape") setEditingCompare(null); }}
                      />
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-emerald-600" onClick={handleCompareSave}>
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingCompare(null)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 group">
                      <span className={hasRealCompare ? "text-muted-foreground" : "text-muted-foreground/60 italic"}>
                        {displayCompare ? `${displayCompare.toFixed(1)} ₾` : "—"}
                      </span>
                      {!hasRealCompare && displayCompare && (
                        <span className="text-[9px] text-muted-foreground/40 ml-1">gen</span>
                      )}
                      <button
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                        onClick={() => { setEditingCompare(row.productId); setEditCompareValue(row.compareAtPrice ? String(row.compareAtPrice) : ""); }}
                      >
                        <Pencil className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2">
                  <button
                    className="text-left hover:underline"
                    title="Adjust stock"
                    onClick={() => setStockTarget({ id: row.productId, title: row.title })}
                  >
                      {(() => {
                        const confirmed = reservedMap[row.productId] || 0;
                        const review = pendingMap[row.productId] || 0;
                        // Stock is deducted on confirm, so add back confirmed-not-shipped for what's physically on the shelf.
                        const onHand = Math.max(0, (stockMap[row.productId] ?? 0)) + confirmed;
                        const shortage = review - (stockMap[row.productId] ?? 0); // >0 → will run out if everything gets confirmed
                        return (
                          <>
                            <span className={`font-bold ${shortage > 0 ? "text-red-500" : ""}`}>{onHand}</span>
                            {confirmed + review > 0 && (
                              <span className="flex items-center gap-1 mt-0.5">
                                {confirmed > 0 && (
                                  <span
                                    title="🔒 დაჯავშნილი — დადასტურებული, ჯერ გაუგზავნელი შეკვეთები"
                                    className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 text-amber-600 px-1.5 py-px text-[10px] font-bold leading-4"
                                  >
                                    <Lock className="w-2.5 h-2.5" />{confirmed}
                                  </span>
                                )}
                                {review > 0 && (
                                  <span
                                    title="👁 განიხილება — ჯერ დაუდასტურებელი შეკვეთები (შესაძლო დაჯავშნა)"
                                    className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/15 text-sky-600 px-1.5 py-px text-[10px] font-bold leading-4"
                                  >
                                    <Eye className="w-2.5 h-2.5" />{review}
                                  </span>
                                )}
                                {shortage > 0 && (
                                  <span
                                    title={`⚠ თუ ყველა განიხილება დადასტურდება, ${shortage} ცალი აკლდება`}
                                    className="inline-flex items-center gap-0.5 rounded-full bg-red-500/15 text-red-600 px-1.5 py-px text-[10px] font-bold leading-4"
                                  >
                                    −{shortage}
                                  </span>
                                )}
                              </span>
                            )}
                          </>
                        );
                      })()}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <ReturnCell value={rec?.collectedUnits || 0} tone="green" rec={rec} buckets={["collected"]} />
                </td>
                <td className="px-3 py-2">
                  <ReturnCell
                    value={(rec?.inTransitUnits || 0) + (rec?.notRegisteredUnits || 0)}
                    tone="amber"
                    rec={rec}
                    buckets={["in_transit", "not_registered"]}
                    sub={
                      rec && (rec.inTransitUnits || rec.notRegisteredUnits) ? (
                        <span className="text-[10px] text-muted-foreground">
                          {rec.inTransitUnits} გზაში · {rec.notRegisteredUnits} დაურეგისტრირებელი
                        </span>
                      ) : undefined
                    }
                  />
                </td>
                <td className="px-3 py-2">
                  <ReturnCell value={rec?.inProgressUnits || 0} tone="muted" rec={rec} buckets={["in_progress"]} />
                </td>
                <td className="px-3 py-2 font-semibold">{rec?.readyToRestockUnits || 0}</td>
                <td className="px-3 py-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleToggleStock(row.productId, row.available); }}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors hover:opacity-80 ${row.available ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
                    title={row.available ? "Click to mark Out of Stock" : "Click to mark In Stock"}
                  >
                    {row.available ? "Active" : "Out of Stock"}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleTogglePriority(row.productId, row.isPriorityImpulse); }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold transition-colors hover:opacity-80 ${row.isPriorityImpulse ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground"}`}
                    title={row.isPriorityImpulse ? "Click to remove impulse priority" : "Click to flag as priority impulse item"}
                  >
                    <Zap className="w-3 h-3" /> {row.isPriorityImpulse ? "Impulse" : "Normal"}
                  </button>
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground truncate max-w-[100px]">{row.vendor || "—"}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground truncate max-w-[100px]">{row.category || "—"}</td>
                {activeTab === "conflicts" && (
                  <td className="px-3 py-2">
                    {row.skuConflict && (
                      <div className="space-y-1">
                        <p className="text-xs text-destructive font-medium">{row.skuConflict.reason}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {row.skuConflict.oldSku} → {row.skuConflict.newSku} • {new Date(row.skuConflict.timestamp).toLocaleDateString()}
                        </p>
                        <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => handleClearConflict(row.productId)}>
                          Mark Resolved
                        </Button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
            <Package className="w-6 h-6" /> Product Management
          </h1>
          {oosCount > 0 && (
            <Badge variant="destructive" className="text-xs">{oosCount} out of stock</Badge>
          )}
          <ToggleStore />
        </div>
        <div className="flex gap-2">
          {!isWarehouse && (
            <>
              <Button onClick={() => setNewProductOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                New Product
              </Button>
              <SyncButton />
              <ClassifyButton />
              <Button onClick={() => setBulkOpen(!bulkOpen)} variant="outline" className="gap-2">
                <Upload className="w-4 h-4" />
                Bulk Update SKUs
              </Button>
            </>
          )}
        </div>
      </div>

      <NewProductModal
        open={newProductOpen}
        onClose={() => setNewProductOpen(false)}
        defaultWarehouse={activeStore === "A" || activeStore === "B" ? activeStore : ""}
        onCreated={refreshProducts}
      />

      {/* Bulk Upload Panel */}
      {bulkOpen && (
        <div className="bg-card rounded-lg border border-border p-4 space-y-4">
          <h3 className="font-bold text-sm">Bulk SKU Update via CSV/XLSX</h3>
          <p className="text-xs text-muted-foreground">
            Upload a file with columns: <code className="font-mono bg-muted px-1 rounded">old_sku</code> and <code className="font-mono bg-muted px-1 rounded">new_sku</code>.
            <span className="text-orange-600 font-medium ml-1">Conflicts are blocked and will not be applied.</span>
          </p>

          {!bulkData ? (
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
              onClick={() => document.getElementById("bulk-sku-file")?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleBulkFile(f); }}
            >
              <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm font-medium">Drop file or click to browse</p>
              <input id="bulk-sku-file" type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleBulkFile(f); }} />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{bulkFileName} — {bulkData.length} rows</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleDownloadReport} className="gap-1">
                    <Download className="w-3 h-3" /> Report
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setBulkData(null)}>Re-upload</Button>
                </div>
              </div>

              {/* Summary */}
              <div className="grid grid-cols-3 md:grid-cols-7 gap-2">
                <div className="bg-muted/50 rounded p-2 text-center">
                  <p className="text-lg font-bold">{bulkData.length}</p>
                  <p className="text-[10px] text-muted-foreground">Total</p>
                </div>
                <div className="bg-emerald-50 rounded p-2 text-center">
                  <p className="text-lg font-bold text-emerald-700">{bulkData.filter(r => r.status === "matched").length}</p>
                  <p className="text-[10px] text-emerald-600">Clean Match</p>
                </div>
                <div className="bg-orange-50 rounded p-2 text-center border border-orange-200">
                  <p className="text-lg font-bold text-orange-700">{bulkConflictCount}</p>
                  <p className="text-[10px] text-orange-600">Conflicts (blocked)</p>
                </div>
                <div className="bg-blue-50 rounded p-2 text-center border border-blue-200">
                  <p className="text-lg font-bold text-blue-700">{bulkData.filter(r => r.status === "already_applied").length}</p>
                  <p className="text-[10px] text-blue-600">Already Applied</p>
                </div>
                <div className="bg-red-50 rounded p-2 text-center">
                  <p className="text-lg font-bold text-red-700">{bulkData.filter(r => r.status === "not_found").length}</p>
                  <p className="text-[10px] text-red-600">Not Found</p>
                </div>
                <div className="bg-amber-50 rounded p-2 text-center">
                  <p className="text-lg font-bold text-amber-700">{bulkData.filter(r => r.status.startsWith("duplicate")).length}</p>
                  <p className="text-[10px] text-amber-600">Duplicates</p>
                </div>
                <div className="bg-gray-50 rounded p-2 text-center">
                  <p className="text-lg font-bold text-gray-500">{bulkData.filter(r => r.status === "empty").length}</p>
                  <p className="text-[10px] text-gray-500">Empty</p>
                </div>
              </div>

              {/* Preview table */}
              <div className="overflow-x-auto rounded-lg border border-border max-h-[300px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-bold">Row</th>
                      <th className="text-left px-3 py-2 font-bold">Old SKU</th>
                      <th className="text-left px-3 py-2 font-bold">New SKU</th>
                      <th className="text-left px-3 py-2 font-bold">Status</th>
                      <th className="text-left px-3 py-2 font-bold">Product / Issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkData.map((row, i) => (
                      <tr key={i} className={`border-t border-border ${row.status === "conflict" ? "bg-orange-50/50" : ""}`}>
                        <td className="px-3 py-2 text-muted-foreground">{row.rowNum}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.oldSku}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.newSku}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${statusColors[row.status]}`}>
                            {row.status === "conflict"
                              ? "⚠ conflict"
                              : row.status === "already_applied"
                              ? "already applied"
                              : row.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs max-w-[280px]">
                          {row.status === "conflict" ? (
                            <div>
                              <p className="font-medium text-orange-700">{row.matchedTitle}</p>
                              <p className="text-orange-600 text-[10px]">{row.error}</p>
                              <p className="text-[10px] text-muted-foreground italic">Blocked — resolve this SKU first</p>
                            </div>
                          ) : (
                            <span className="truncate block">{row.matchedTitle || row.error || "—"}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-2 justify-end items-center">
                <Button variant="outline" onClick={() => { setBulkOpen(false); setBulkData(null); }}>Cancel</Button>
                <Button
                  onClick={handleBulkApply}
                  disabled={bulkMatched === 0 || bulkApplying}
                  className="gap-2"
                >
                  <Check className="w-4 h-4" />
                  Apply {bulkMatched} Updates
                  {bulkConflictCount > 0 && (
                    <Badge variant="outline" className="ml-1 bg-orange-100 text-orange-800 border-orange-300 text-[10px]">
                      {bulkConflictCount} blocked
                    </Badge>
                  )}
                </Button>
              </div>

              {bulkErrors.length > 0 && (
                <p className="text-xs text-amber-700">
                  ⚠ {bulkErrors.length} rows with errors (including conflicts/already-applied) will be skipped.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Courier returns summary + period filter (same calculation as Courier > Restock) */}
      <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center gap-3">
          {courierLoading ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-3 h-3 animate-spin" /> კურიერის მონაცემები იტვირთება...
            </span>
          ) : (
            <span className="font-medium">
              ქვემოთ ნაჩვენები {pageRows.length} პროდუქტის ზუსტი ჯამი:{" "}
              <span className="text-emerald-700 font-bold">{visibleRecoveryTotals.collectedUnits}</span> უკვე დაგვიბრუნდა ·{" "}
              <span className="text-amber-700 font-bold">{visibleRecoveryTotals.inTransitUnits + visibleRecoveryTotals.notRegisteredUnits}</span>{" "}
              დასაბრუნებელია ({visibleRecoveryTotals.inTransitUnits} გზაშია, {visibleRecoveryTotals.notRegisteredUnits} ჯერ არ გამოგზავნილა) ·{" "}
              <span className="text-muted-foreground font-bold">{visibleRecoveryTotals.inProgressUnits}</span> ჯერ კურიერთანაა
            </span>
          )}
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">პერიოდი</span>
            <Input type="date" value={recFrom} onChange={(e) => setRecFrom(e.target.value)} className="h-7 w-36 text-xs" />
            <span className="text-muted-foreground">—</span>
            <Input type="date" value={recTo} onChange={(e) => setRecTo(e.target.value)} className="h-7 w-36 text-xs" />
            {(recFrom || recTo) && (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setRecFrom(""); setRecTo(""); }}>
                გასუფთავება
              </Button>
            )}
            {!recFrom && !recTo && <span className="text-muted-foreground">(მთელი პერიოდი)</span>}
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center gap-1 text-muted-foreground cursor-default">
                <Info className="w-3.5 h-3.5" /> რას ნიშნავს?
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-[320px] text-[11px]">
              მხოლოდ ის შეკვეთები ითვლება, რომლებიც კურიერის ატვირთულ ფაილშია.
              <br />• უკვე დაგვიბრუნდა — ვერ ჩაბარდა და ნივთი ფიზიკურად ჩამოგვივიდა, გასაყიდად მზადაა.
              <br />• დასაბრუნებელია — ვერ ჩაბარდა, ნივთი ჯერ ჩვენთან არ არის.
              <br />• ჯერ კურიერთანაა — შეკვეთა ჯერ ჩაბარების პროცესშია, ჯერ არ ვიცით დაბრუნდება თუ არა.
            </TooltipContent>
          </Tooltip>
        </div>
      </div>


      {/* Tabs: All Products / Conflicting SKUs */}
      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setPage(0); }}>
        <div className="flex flex-wrap items-center gap-3">
          <TabsList>
            <TabsTrigger value="all" className="gap-1.5">
              All Products
              <Badge variant="secondary" className="ml-1 text-[10px] h-5 min-w-5 px-1.5">
                {baseRows.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="oos" className="gap-1.5">
              Out of Stock
              {oosRows.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-[10px] h-5 min-w-5 px-1.5">
                  {oosRows.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="conflicts" className="gap-1.5">
              Conflicting SKUs
              {conflictRows.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-[10px] h-5 min-w-5 px-1.5">
                  {conflictRows.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="verified" className="gap-1.5">
              Verified
              {verifiedRows.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-[10px] h-5 min-w-5 px-1.5">
                  {verifiedRows.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="unverified" className="gap-1.5">
              Not Verified
              {unverifiedRows.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-[10px] h-5 min-w-5 px-1.5">
                  {unverifiedRows.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              className="w-4 h-4 accent-primary cursor-pointer"
              checked={showOOS}
              onChange={(e) => { setShowOOS(e.target.checked); setPage(0); }}
            />
            Show out of stock items
          </label>
        </div>


        <TabsContent value="all" className="space-y-3 mt-3">
          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, SKU, or vendor..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="pl-9 h-10"
            />
            {search && looksLikeSku(search) && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                SKU search
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {filtered.length} products {search && `(filtered from ${baseRows.length})`}
          </p>

          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {renderProductTable(pageRows)}
              {totalPages > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Previous</Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="oos" className="space-y-3 mt-3">
          {oosRows.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Package className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="font-medium">All products are in stock</p>
              <p className="text-sm">Click the status badge on any product to toggle availability.</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{oosRows.length} product{oosRows.length > 1 ? "s" : ""} marked out of stock</p>
              {renderProductTable(activeTab === "oos" ? pageRows : oosRows)}
            </>
          )}
        </TabsContent>

        <TabsContent value="conflicts" className="space-y-3 mt-3">
          {conflictRows.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="font-medium">No SKU conflicts</p>
              <p className="text-sm">Conflicts from bulk updates will appear here for warehouse review.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-orange-700">
                  {conflictRows.length} product{conflictRows.length > 1 ? "s" : ""} with SKU conflicts — review and resolve
                </p>
                <Button variant="outline" size="sm" onClick={handleClearAllConflicts} className="text-xs">
                  Clear All Conflicts
                </Button>
              </div>

              {/* Search in conflicts */}
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search conflicts..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                  className="pl-9 h-10"
                />
              </div>

              {renderProductTable(pageRows)}
              {totalPages > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Previous</Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="unverified" className="space-y-3 mt-3">
          <p className="text-sm text-muted-foreground">
            {unverifiedRows.length} product{unverifiedRows.length === 1 ? "" : "s"} never confirmed by a packer scan or locked SKU — review these manually.
          </p>

          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search unverified..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="pl-9 h-10"
            />
          </div>

          {renderProductTable(pageRows)}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Previous</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Next</Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="verified" className="space-y-3 mt-3">
          <p className="text-sm text-muted-foreground">
            {verifiedRows.length} product{verifiedRows.length === 1 ? "" : "s"} confirmed by a packer scan, resolved from the queue, or with a locked SKU.
          </p>

          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search verified..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="pl-9 h-10"
            />
          </div>

          {renderProductTable(pageRows)}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Previous</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Next</Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>


      {/* SKU Reassignment Dialog */}
      {reviewProduct && <Suspense fallback={<Loader2 className="animate-spin"/>}><ProductReviewManager key={reviewProduct.productId} product={reviewProduct} onClose={() => setReviewProduct(null)}/></Suspense>}
      <Dialog open={!!reassignSku} onOpenChange={(open) => { if (!open) setReassignSku(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Move SKU to another product</DialogTitle>
          </DialogHeader>
          {reassignSku && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="text-muted-foreground">Moving SKU from:</p>
                <p className="font-medium mt-1">{reassignSku.fromTitle}</p>
                <Badge variant="outline" className="mt-1 font-mono">{reassignSku.sku}</Badge>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search target product by title, SKU, or vendor..."
                  value={reassignSearch}
                  onChange={(e) => setReassignSearch(e.target.value)}
                  className="pl-9"
                  autoFocus
                />
              </div>

              {reassignSearch.trim().length > 0 && (
                <div className="max-h-[300px] overflow-y-auto rounded-lg border border-border">
                  {reassignFilteredProducts.length === 0 ? (
                    <p className="text-sm text-muted-foreground p-4 text-center">No products found</p>
                  ) : (
                    reassignFilteredProducts.map((row) => (
                      <button
                        key={row.productId}
                        className="w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors text-left border-b border-border last:border-b-0"
                        disabled={reassigning}
                        onClick={() => handleReassignSku(row.productId)}
                      >
                        <div className="w-10 h-10 rounded border border-border overflow-hidden bg-muted/30 flex-shrink-0 flex items-center justify-center">
                          {row.image && row.image !== "/placeholder.svg" ? (
                            <img src={row.image} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-muted-foreground/50" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{row.title}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {row.sku ? `Current SKU: ${row.sku}` : "No SKU"}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}

              {reassigning && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Reassigning...
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {imageManagerProduct && (
        <NewProductModal
          open={!!imageManagerProduct}
          onClose={() => setImageManagerProduct(null)}
          editProductId={imageManagerProduct.productId}
          onCreated={refreshProducts}
        />
      )}

      {stockTarget && (
        <StockAdjustModal
          open={!!stockTarget}
          onClose={() => setStockTarget(null)}
          productId={stockTarget.id}
          productTitle={stockTarget.title}
          currentStock={stockMap[stockTarget.id] ?? 0}
          reserved={reservedMap[stockTarget.id] ?? 0}
          onUpdated={(newStock) => setStockMap((prev) => ({ ...prev, [stockTarget.id]: newStock }))}
        />
      )}
    </div>
  );
};

export default AdminProducts;
