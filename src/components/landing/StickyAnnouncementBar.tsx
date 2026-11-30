import { memo } from "react";
import { Gift } from 'lucide-react';
import '@/styles/landing-order.css';

function FestiveFirework() {
  return (
    <svg className="new-year-firework" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M20 3v9m0 16v9M3 20h9m16 0h9M8 8l6 6m12 12 6 6M8 32l6-6m12-12 6-6" />
        <path className="new-year-firework-red" d="m13 3 4 10m6 14 4 10M3 13l10 4m14 6 10 4M3 27l10-4m14-6 10-4M13 37l4-10m6-14 4-10" />
      </g>
    </svg>
  );
}

const StickyAnnouncementBar = memo((_props: { variant?: "camera" | "keratin" }) => {
  return (
    <div className="new-year-band sticky top-0 z-[60] w-full isolate">
      <div className="new-year-band-content max-w-lg mx-auto h-9 px-1.5 flex items-center justify-center">
        <Gift className="new-year-gold new-year-gift w-5 h-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
        <span className="new-year-band-label flex items-center gap-1 font-extrabold leading-tight whitespace-nowrap">
          <span>საახალწლო</span>
          <span className="new-year-sale-highlight">ფასდაკლებები</span>
          <span>დაიწყო!</span>
        </span>
        <FestiveFirework />
      </div>
    </div>
  );
});

StickyAnnouncementBar.displayName = "StickyAnnouncementBar";
export default StickyAnnouncementBar;
