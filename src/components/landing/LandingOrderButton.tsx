import type { ReactNode } from 'react';
import { ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import RepeatOrderBlock from './RepeatOrderBlock';
import type { LastOrderRecord } from '@/lib/lastOrderStore';
import '@/styles/landing-order.css';

export default function LandingOrderButton({ onOrder, label = 'შეუკვეთე ახლა', repeatBlocked, onReorder, disabled = false }: {
  onOrder: () => void;
  label?: ReactNode;
  repeatBlocked?: LastOrderRecord | null;
  onReorder: () => void;
  disabled?: boolean;
}) {
  if (repeatBlocked) return <RepeatOrderBlock orderNumber={repeatBlocked.orderNumber} onReorder={onReorder} />;
  return <Button type="button" data-inline-order onClick={onOrder} disabled={disabled} size="lg" className="landing-order-button w-full gap-2">
    <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden="true" /><span>{label}</span>
  </Button>;
}