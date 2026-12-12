import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { NEW_YEAR_BUNDLE_CAP } from "@/lib/newYearBundle";

export interface NewYearBundleStatus {
  offerCap: number;
  orderCount: number;
  remaining: number;
}

export function useNewYearBundleStatus(enabled: boolean) {
  return useQuery({
    queryKey: ["new-year-bundle-status"],
    enabled,
    queryFn: async (): Promise<NewYearBundleStatus> => {
      const { data, error } = await (supabase as any).rpc("new_year_bundle_status");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error("Bundle availability is unavailable");
      return {
        offerCap: Number(row.offer_cap ?? NEW_YEAR_BUNDLE_CAP),
        orderCount: Number(row.order_count ?? 0),
        remaining: Math.max(0, Number(row.remaining ?? 0)),
      };
    },
    staleTime: 10_000,
    refetchInterval: enabled ? 15_000 : false,
    refetchOnWindowFocus: true,
    retry: 2,
  });
}
