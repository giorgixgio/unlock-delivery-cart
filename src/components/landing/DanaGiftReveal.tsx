import { useEffect, useRef, useState } from 'react';
import { Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Product } from '@/lib/constants';
import type { FreeGiftOffer } from '@/lib/freeGiftOffers';
import { loadCustomerInfo, saveCustomerInfo } from '@/lib/customerStore';
import FreeGiftCard from './FreeGiftCard';
import ScratchGiftPopup from './ScratchGiftPopup';

const DANA_SCRATCH_DELAY_MS = 4000;
const DANA_SCRATCH_SCROLL_PX = 160;

/** A reveal only: the shared checkout attaches the gift independently. */
export default function DanaGiftReveal({
  offer,
  giftProduct,
  modalOpen,
  revealed,
  onReveal,
}: {
  offer: FreeGiftOffer;
  giftProduct: Product;
  modalOpen: boolean;
  revealed: boolean;
  onReveal: () => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = useRef(false);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;
  useEffect(() => {
    if (modalOpen || shown.current) return;
    const trigger = () => {
      if (shown.current) return;
      shown.current = true;
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      onRevealRef.current();
      setOpen(true);
    };
    const timer = setTimeout(trigger, DANA_SCRATCH_DELAY_MS);
    const onScroll = () => {
      if (window.scrollY >= DANA_SCRATCH_SCROLL_PX) trigger();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(timer); window.removeEventListener('scroll', onScroll); };
  }, [modalOpen]);

  const popup = open && !modalOpen && (
    <ScratchGiftPopup
      image={giftProduct.image}
      prize={{ title: giftProduct.title, valueGel: offer.valueGel ?? giftProduct.price }}
      initialPhone={loadCustomerInfo()?.phone || ''}
      onClose={() => { onReveal(); setOpen(false); }}
      onActivate={(phone) => {
        const saved = loadCustomerInfo();
        saveCustomerInfo({ name: saved?.name, phone, region: saved?.region || '', address: saved?.address || '' });
        onReveal();
        setOpen(false);
      }}
    />
  );

  if (!revealed) return popup || null;

  return (
    <div className="space-y-3">
      <FreeGiftCard offer={offer} giftProduct={giftProduct} />
      <Button variant="outline" className="w-full min-h-12 text-base" onClick={() => { shown.current = true; setOpen(true); }}>
        <Gift className="mr-2 h-5 w-5" />გადაფხიკე და ნახე საჩუქარი
      </Button>
      {popup}
    </div>
  );
}