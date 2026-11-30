import { memo } from "react";
import { Sparkles, TreePine } from 'lucide-react';
import '@/styles/landing-order.css';

const StickyAnnouncementBar = memo((_props: { variant?: "camera" | "keratin" }) => {
  return (
    <div className="new-year-band sticky top-0 z-[60] w-full isolate">
      <div className="max-w-lg mx-auto h-9 px-3 flex items-center justify-center gap-2">
        <TreePine className="new-year-gold w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold leading-tight">საახალწლო ფასდაკლებები დაიწყო</span>
        <Sparkles className="new-year-gold w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
});

StickyAnnouncementBar.displayName = "StickyAnnouncementBar";
export default StickyAnnouncementBar;
