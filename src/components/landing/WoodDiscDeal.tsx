import { useEffect, useState } from 'react';
import { woodDiscTimerSeconds } from '@/lib/woodDiscTimer';

/** 3-disc "1 + 2" deal banner with an evergreen 19-minute countdown (presentation only). */
export default function WoodDiscDeal({ total }: { total?: string }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = woodDiscTimerSeconds(start, now);
  const mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return (
    <div className="mt-3 rounded-lg bg-success px-3 py-2 text-success-foreground">
      <p className="text-base font-black">🔥 1 + 2 საჩუქრად — 1-ის ნაცვლად იღებ 3 დისკს{total ? ` ${total}₾-ად` : ''}</p>
      <p className="text-sm font-bold">⏱ შეთავაზება მთავრდება: <span className="tabular-nums text-base font-black">{mm}:{ss}</span></p>
    </div>
  );
}
