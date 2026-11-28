import { useEffect, useRef, type ReactNode } from 'react';
import '@/styles/landing-order.css';

export default function LandingStickyOrder({ hidden, children, className = '' }: { hidden: boolean; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) ref.current.inert = hidden; }, [hidden]);
  return <div ref={ref} data-sticky-order data-hidden={hidden} aria-hidden={hidden} className={`landing-sticky-order ${className}`}>{children}</div>;
}