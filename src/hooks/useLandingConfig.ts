import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface BundleOption {
  qty: number;
  label: string;
  discount_pct: number;
}

export interface BumpConfig {
  enabled: boolean;
  type: string;
  discount_pct: number;
  bump_qty: number;
  /** Optional exact total for the added quantity. */
  fixed_price?: number;
  title: string;
  subtitle: string;
}

export interface LandingSection {
  type: "benefits" | "video" | "reviews" | "faq";
  items?: string[];
  url?: string;
  source?: string;
}

export interface LandingConfig {
  satori_knife?: Partial<import('@/lib/satoriKnifeConfig').SatoriConfig>;
  wood_disc?: Partial<import('@/lib/woodDiscConfig').WoodDiscConfig>;
  mini_camera?: import('@/lib/miniCameraConfig').MiniCameraConfig;
  keratin_mask?: Partial<import('@/lib/keratinMaskConfig').KeratinMaskConfig>;
  brow_stamp?: Partial<import('@/lib/keratinMaskConfig').KeratinMaskConfig>;
  new_year_bundle?: { hero_image?: string };
  hero_title?: string;
  hero_subtitle?: string;
  sections?: LandingSection[];
  bundle?: {
    enabled: boolean;
    default_qty: number;
    bundle_options: BundleOption[];
  };
  bump?: BumpConfig;
}

export interface ProductLandingConfig {
  id: string;
  product_handle: string;
  landing_variant: string;
  landing_config: LandingConfig | null;
  landing_use_cod_modal: boolean;
  landing_bypass_min_cart: boolean;
  /** Per-product upsell override. TRUE forces ON even when global is OFF. */
  landing_upsell_enabled: boolean | null;
  /** 1+1 offer (buy 1 get 1 free) — gated per product. */
  offer_1plus1_enabled: boolean;
  /** Evergreen countdown length in minutes for the 1+1 offer. */
  offer_timer_minutes: number;
}


export function useLandingConfig(handle: string | undefined) {
  return useQuery({
    queryKey: ["landing-config", handle],
    queryFn: async (): Promise<ProductLandingConfig | null> => {
      if (!handle) return null;
      const { data, error } = await supabase
        .from("product_landing_config")
        .select("*")
        .eq("product_handle", handle)
        .maybeSingle();
      if (error) {
        console.warn("Failed to fetch landing config:", error);
        return null;
      }
      if (!data) return null;
      return {
        ...data,
        landing_config: data.landing_config as LandingConfig | null,
        offer_1plus1_enabled: (data as any).offer_1plus1_enabled ?? false,
        offer_timer_minutes: (data as any).offer_timer_minutes ?? 59,
      };
    },


    staleTime: 5 * 60 * 1000,
    enabled: !!handle,
  });
}
