import { Banknote, Truck, PackageCheck, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { LANDING_POLICY_REASSURANCE } from '@/lib/storePolicies';
import { deliveredCountFloor } from '@/lib/landingPresentation';
import type { Product } from '@/lib/constants';
import ProductPhotoReviewStrip from './ProductPhotoReviewStrip';

export default function LandingOrderTrust({ product, showPhotoReviews = true }: { product: Product; showPhotoReviews?: boolean }) {
  const { data } = useQuery({
    queryKey: ['product-delivered-orders', product.id, product.sku],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('product_delivered_order_count', { p_product_id: product.id, p_sku: product.sku || '' });
      if (error) throw error;
      return Number(data);
    }, staleTime: 10 * 60 * 1000, gcTime: 30 * 60 * 1000, retry: 1, refetchOnWindowFocus: false,
  });
  const count = deliveredCountFloor(data ?? 0);
  return <><div className="landing-policy-panel py-3 space-y-3">
    <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm font-semibold leading-snug">
      <span className="flex gap-2 items-start"><Banknote className="w-4 h-4 shrink-0 text-success" />გადახდა მიტანისას</span>
      <span className="flex gap-2 items-start"><Truck className="w-4 h-4 shrink-0 text-success" />{LANDING_POLICY_REASSURANCE.deliveryLabel}</span>
      <span className="flex gap-2 items-start"><PackageCheck className="w-4 h-4 shrink-0 text-muted-foreground" />{LANDING_POLICY_REASSURANCE.inspectionLabel}</span>
    </div>
    {count > 0 && <p className="flex items-center justify-center gap-2 text-sm font-bold"><Users className="w-4 h-4 text-success" />{count}+ მომხმარებელმა უკვე მიიღო</p>}
  </div>{showPhotoReviews && <ProductPhotoReviewStrip productId={product.id}/>}</>;
}