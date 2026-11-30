import { useEffect, useRef, useState } from 'react';
import { Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Product } from '@/lib/constants';
import type { FreeGiftOffer } from '@/lib/freeGiftOffers';
import { loadCustomerInfo, saveCustomerInfo } from '@/lib/customerStore';
import FreeGiftCard from './FreeGiftCard';
import ScratchGiftPopup from './ScratchGiftPopup';

/** A reveal only: the shared checkout attaches the gift independently. */
export default function DanaGiftReveal({ offer, giftProduct, modalOpen }: { offer: FreeGiftOffer; giftProduct: Product; modalOpen: boolean }) {
  const [open, setOpen] = useState(false);
  const shown = useRef(false);
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (modalOpen || shown.current) return;
    const timer = setTimeout(() => { shown.current = true; setOpen(true); }, 13000);
    const onScroll = () => {
      if (!shown.current && anchor.current && anchor.current.getBoundingClientRect().bottom < window.innerHeight * 0.5) {
        shown.current = true; clearTimeout(timer); setOpen(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(timer); window.removeEventListener('scroll', onScroll); };
  }, [modalOpen]);
  return <div ref={anchor} className="space-y-3">
    <FreeGiftCard offer={offer} giftProduct={giftProduct}/>
    <Button variant="outline" className="w-full min-h-12 text-base" onClick={() => { shown.current = true; setOpen(true); }}><Gift className="mr-2 h-5 w-5"/>გადაფხიკე და ნახე საჩუქარი</Button>
    {open && !modalOpen && <ScratchGiftPopup image={giftProduct.image} guaranteedGift initialPhone={loadCustomerInfo()?.phone || ''} onClose={() => setOpen(false)} onActivate={(phone) => {
      const saved = loadCustomerInfo();
      saveCustomerInfo({ name: saved?.name, phone, region: saved?.region || '', address: saved?.address || '' });
      setOpen(false);
    }}/>}</div>;
}