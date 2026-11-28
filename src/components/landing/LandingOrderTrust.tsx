import { Banknote, Truck, PackageCheck, RotateCcw, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { LANDING_POLICY_REASSURANCE } from '@/lib/storePolicies';
import { deliveredCountFloor } from '@/lib/landingPresentation';
import type { Product } from '@/lib/constants';

export default function LandingOrderTrust({ product }: { product: Product }) {
  const { data } = useQuery({
    queryKey: ['product-delivered-orders', product.id, product.sku],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('product_delivered_order_count', { p_product_id: product.id, p_sku: product.sku || '' });
      if (error) throw error;
      return Number(data);
    }, staleTime: 10 * 60 * 1000, gcTime: 30 * 60 * 1000, retry: 1, refetchOnWindowFocus: false,
  });
  const count = deliveredCountFloor(data ?? 0);
  return <div className="landing-policy-panel py-3 space-y-3">
    <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm font-semibold leading-snug">
      <span className="flex gap-2 items-start"><Banknote className="w-4 h-4 shrink-0 text-success" />გადახდა მიტანისას</span>
      <span className="flex gap-2 items-start"><Truck className="w-4 h-4 shrink-0 text-success" />{LANDING_POLICY_REASSURANCE.deliveryLabel}</span>
      <span className="flex gap-2 items-start"><PackageCheck className="w-4 h-4 shrink-0 text-muted-foreground" />{LANDING_POLICY_REASSURANCE.inspectionLabel}</span>
      <Link to="/returns" className="flex gap-2 items-start underline underline-offset-2"><RotateCcw className="w-4 h-4 shrink-0 text-success" />დაბრუნების პოლიტიკა</Link>
    </div>
    {count > 0 && <p className="flex items-center justify-center gap-2 text-sm font-bold"><Users className="w-4 h-4 text-success" />{count}+ მომხმარებელმა უკვე მიიღო</p>}
  </div>;
}