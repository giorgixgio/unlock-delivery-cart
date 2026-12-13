import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore, useMemo } from "react";
import { Product } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";
import { getStockOverrides, subscribeOverrides } from "@/lib/stockOverrideStore";
import { getSiteWarehouse } from "@/config/siteConfig";

const CACHE_KEY = "bigmart-products-v11";
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes
const PRODUCT_FETCH_RETRIES = 3;
const PRODUCT_SELECT_COLS =
  "id,title,handle,description,vendor,sku,price,compare_at_price,image,images,category,tags,available,bin_location,is_verified,is_priority_impulse,warehouse";

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

// Priority-ordered tag-to-category mapping
const TAG_CATEGORY_RULES: Array<{ keywords: string[]; category: string }> = [
  { keywords: ["სამზარეულო"], category: "სამზარეულო" },
  { keywords: ["მანქანა", "ავტო"], category: "ავტომობილი" },
  { keywords: ["სილამაზე", "თავის მოვლა", "კანი"], category: "თავის-მოვლა-სილამაზე" },
  { keywords: ["სპორტი", "ფიტნესი"], category: "სპორტი-აქტიური-ცხოვრება" },
  { keywords: ["ბავშვ"], category: "ბავშვები" },
  { keywords: ["ბაღი", "ეზო"], category: "ბაღი-ეზო" },
  { keywords: ["აბაზანა", "სანტექნიკა"], category: "აბაზანა-სანტექნიკა" },
  { keywords: ["განათება", "ნათურა", "ლამპა"], category: "განათება" },
  { keywords: ["ელექტრონიკა", "გაჯეტ"], category: "ელექტრონიკა-გაჯეტები" },
  { keywords: ["ხელსაწყო"], category: "ხელსაწყოები" },
  { keywords: ["აქსესუარ"], category: "აქსესუარები" },
  { keywords: ["სახლი", "ინტერიერი"], category: "სახლი-ინტერიერი" },
];

function categorizeByTags(tags: string[], title: string): string {
  const searchText = [...tags, title].join(" ").toLowerCase();
  for (const rule of TAG_CATEGORY_RULES) {
    for (const kw of rule.keywords) {
      if (searchText.includes(kw.toLowerCase())) {
        return rule.category;
      }
    }
  }
  return "uncategorized";
}

// Shopify CDN supports _WIDTHx on filename for resized images
export function shopifyThumb(src: string, size = 400): string {
  if (!src || src === "/placeholder.svg") return "/placeholder.svg";
  // Only transform Shopify CDN URLs
  if (!src.includes("cdn.shopify.com")) return src;
  // Skip transform if URL already has a Shopify size suffix (e.g. _400x, _800x)
  if (/_\d+x(\.|$|\?)/.test(src)) return src;
  return src.replace(/\.([a-z]+)(\?|$)/, `_${size}x.$1$2`);
}

interface DbProduct {
  id: string;
  title: string;
  handle: string;
  description: string;
  vendor: string;
  sku: string;
  price: number;
  compare_at_price: number | null;
  image: string;
  images: any;
  category: string;
  tags: string[];
  available: boolean;
}

function mapDbProduct(p: DbProduct, extraCategories?: string[]): Product {
  const category = p.category && p.category !== "uncategorized"
    ? p.category
    : categorizeByTags(p.tags || [], p.title);
  const categories = extraCategories && extraCategories.length > 0
    ? Array.from(new Set([category, ...extraCategories]))
    : [category];
  return {
    id: p.id,
    title: p.title,
    price: Number(p.price) || 0,
    compareAtPrice: p.compare_at_price ? Number(p.compare_at_price) : null,
    image: shopifyThumb(p.image || "/placeholder.svg", 400),
    images: Array.isArray(p.images) ? p.images : [],
    category,
    categories,
    tags: p.tags || [],
    sku: p.sku || "",
    available: p.available ?? true,
    isVerified: (p as any).is_verified ?? true,
    isPriorityImpulse: (p as any).is_priority_impulse ?? false,
    description: p.description || "",
    vendor: p.vendor || "",
    handle: p.handle || "",
    warehouse: ((p as any).warehouse as string) || "B",
    binLocation: ((p as any).bin_location as string) || "",
  };
}

function readCache(): { data: Product[]; fresh: boolean } | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const { data, timestamp } = JSON.parse(cached);
    if (!Array.isArray(data) || data.length === 0) return null;
    return { data, fresh: Date.now() - timestamp <= CACHE_TTL };
  } catch {
    return null;
  }
}

function getFromLocalCache(): Product[] | null {
  const c = readCache();
  return c && c.fresh ? c.data : null;
}

export function clearProductsCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("bigmart-products-v")) localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function saveToLocalCache(products: Product[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data: products, timestamp: Date.now() }));
  } catch {
    // quota exceeded — ignore
  }
}

async function fetchAllProducts(skipCache = false): Promise<Product[]> {
  const cached = skipCache ? null : getFromLocalCache();
  if (cached) return cached;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < PRODUCT_FETCH_RETRIES; attempt++) {
    try {
      // PostgREST caps one request at 1000 rows — page through so 500+ SKUs
      // (and beyond) all land in local state on the very first load.
      const PAGE = 1000;
      const rows: DbProduct[] = [];
      let from = 0;
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { data, error } = await supabase
          .from("products")
          .select(PRODUCT_SELECT_COLS)
          .order("title")
          .range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...((data || []) as DbProduct[]));
        if (!data || data.length < PAGE) break;
        from += PAGE;
      }

      // An empty response during a backend wake-up must not become a valid
      // ten-minute catalog cache. The production catalog is never empty.
      if (rows.length === 0) throw new Error("Product catalog returned no rows");

      const catsRes = await supabase
        .from("product_categories")
        .select("product_id, category");

      const catMap = new Map<string, string[]>();
      for (const row of catsRes.data || []) {
        const list = catMap.get(row.product_id) || [];
        list.push(row.category);
        catMap.set(row.product_id, list);
      }

      const products = rows.map((p) => mapDbProduct(p, catMap.get(p.id)));

      // Deduplicate by id
      const seen = new Set<string>();
      const unique: Product[] = [];
      for (const p of products) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          unique.push(p);
        }
      }

      saveToLocalCache(unique);
      return unique;
    } catch (error) {
      lastError = error;
      console.warn(`Product catalog attempt ${attempt + 1} failed`, error);
      if (attempt + 1 < PRODUCT_FETCH_RETRIES) await wait(500 * (attempt + 1));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Product catalog unavailable");
}

/**
 * Returns products with stock overrides applied reactively.
 * When an admin toggles stock, ALL mounted components update instantly.
 */
export function useProducts(options?: { fresh?: boolean; enabled?: boolean }) {
  const fresh = options?.fresh ?? false;
  const enabled = options?.enabled ?? true;
  const { data: rawProducts, isLoading, isFetching, isPlaceholderData, error } = useQuery({
    queryKey: ["bigmart-products"],
    queryFn: () => fetchAllProducts(fresh),
    enabled,
    staleTime: fresh ? 0 : 10 * 60 * 1000,
    refetchOnMount: fresh ? "always" : undefined,
    refetchOnReconnect: "always",
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    gcTime: 30 * 60 * 1000,
    // Paint the last known catalog immediately, even if its freshness window
    // elapsed while the backend was unavailable.
    placeholderData: () => readCache()?.data,
  });


  // Subscribe to the override store — triggers re-render on every toggle
  const overrides = useSyncExternalStore(subscribeOverrides, getStockOverrides);

  // Apply overrides on top of DB data
  const data = useMemo(() => {
    if (!rawProducts) return undefined;
    if (Object.keys(overrides).length === 0) return rawProducts;
    return rawProducts.map(p =>
      overrides[p.id] !== undefined ? { ...p, available: overrides[p.id] } : p
    );
  }, [rawProducts, overrides]);

  return { data, isLoading, isFetching, isPlaceholderData, error };
}

/**
 * Storefront-facing product list: only verified products belonging to the
 * warehouse of the visiting domain (trendmart.ge -> B, bigmart.ge -> A).
 * Admin surfaces keep using useProducts() to see everything.
 */
export function useStorefrontProducts(options?: { enabled?: boolean }) {
  const { data, isLoading, error } = useProducts(options);
  const warehouse = getSiteWarehouse();
  const filtered = useMemo(
    () =>
      data
        ? data.filter(p => p.isVerified && (p.warehouse || "B") === warehouse)
        : undefined,
    [data, warehouse]
  );
  return { data: filtered, isLoading, error };
}

function findCachedProduct(lookup: { id?: string | null; handle?: string | null; slug?: string | null }): Product | undefined {
  const cached = readCache()?.data;
  if (!cached) return undefined;
  if (lookup.id) return cached.find((p) => p.id === lookup.id);
  if (lookup.handle) return cached.find((p) => p.handle === lookup.handle || p.id === lookup.slug);
  return undefined;
}

async function fetchSingleProduct(lookup: { id?: string | null; handle?: string | null; slug?: string | null }): Promise<Product | null> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < PRODUCT_FETCH_RETRIES; attempt++) {
    try {
      if (lookup.id) {
        const { data, error } = await supabase.from("products").select(PRODUCT_SELECT_COLS).eq("id", lookup.id).maybeSingle();
        if (error) throw error;
        return data ? mapDbProduct(data as DbProduct) : null;
      }
      if (lookup.handle) {
        const { data, error } = await supabase.from("products").select(PRODUCT_SELECT_COLS).eq("handle", lookup.handle).maybeSingle();
        if (error) throw error;
        if (data) return mapDbProduct(data as DbProduct);
      }
      if (lookup.slug) {
        const { data, error } = await supabase.from("products").select(PRODUCT_SELECT_COLS).eq("id", lookup.slug).maybeSingle();
        if (error) throw error;
        return data ? mapDbProduct(data as DbProduct) : null;
      }
      return null;
    } catch (error) {
      lastError = error;
      if (attempt + 1 < PRODUCT_FETCH_RETRIES) await wait(400 * (attempt + 1));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Product unavailable");
}

/** Loads a single product for /p/:slug without downloading the full catalog. */
export function useLandingProduct(lookup: { id?: string | null; handle?: string | null; slug?: string | null }) {
  const enabled = Boolean(lookup.id || lookup.handle || lookup.slug);
  const { data: rawProduct, isLoading, isFetching, isPlaceholderData, error } = useQuery({
    queryKey: ["landing-product", lookup.id || "", lookup.handle || "", lookup.slug || ""],
    queryFn: () => fetchSingleProduct(lookup),
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    retry: 2,
    placeholderData: () => findCachedProduct(lookup),
  });

  const overrides = useSyncExternalStore(subscribeOverrides, getStockOverrides);
  const data = useMemo(() => {
    if (!rawProduct) return rawProduct ?? null;
    return overrides[rawProduct.id] !== undefined
      ? { ...rawProduct, available: overrides[rawProduct.id] }
      : rawProduct;
  }, [rawProduct, overrides]);

  return { data, isLoading, isFetching, isPlaceholderData, error };
}

/** Loads only the given SKUs (e.g. the New Year bundle) instead of the full catalog. */
export function useProductsBySkus(skus: readonly string[], enabled = true) {
  const { data: rawProducts, isLoading, isFetching } = useQuery({
    queryKey: ["products-by-sku", ...skus],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select(PRODUCT_SELECT_COLS).in("sku", skus as string[]);
      if (error) throw error;
      return (data ?? []).map((row) => mapDbProduct(row as DbProduct));
    },
    enabled: enabled && skus.length > 0,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
    placeholderData: () => readCache()?.data?.filter((p) => skus.includes(String(p.sku))),
  });
  const overrides = useSyncExternalStore(subscribeOverrides, getStockOverrides);
  const data = useMemo(() => rawProducts?.map((p) => overrides[p.id] !== undefined ? { ...p, available: overrides[p.id] } : p), [rawProducts, overrides]);
  return { data, isLoading, isFetching };
}
