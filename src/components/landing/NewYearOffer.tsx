import { memo, useEffect, useState } from 'react';
import { Sparkles, TreePine, Timer } from 'lucide-react';
import '@/styles/landing-order.css';

// Preserve the existing session-based, repeating 60-minute presentation timer.
function remainingSeconds() {
  const now = Date.now();
  let end = Number(sessionStorage.getItem('announcement_countdown_end'));
  if (!Number.isFinite(end) || end <= now) {
    end = now + 3600 * 1000;
    sessionStorage.setItem('announcement_countdown_end', String(end));
  }
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export const NewYearOfferTimer = memo(function NewYearOfferTimer() {
  const [seconds, setSeconds] = useState(remainingSeconds);
  useEffect(() => {
    const interval = setInterval(() => setSeconds(remainingSeconds()), 1000);
    return () => clearInterval(interval);
  }, []);
  return <div className="new-year-timer flex items-center justify-between gap-2 rounded-md px-3 py-2 my-2">
    <span className="flex items-center gap-1.5 text-xs font-bold leading-snug"><Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />საახალწლო ფასი</span>
    <span className="new-year-clock flex items-center gap-1.5 text-sm font-extrabold tabular-nums shrink-0" role="timer" aria-live="off" aria-label="შეთავაზების ტაიმერი"><Timer className="w-3.5 h-3.5" aria-hidden="true" />{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</span>
  </div>;
});

export function NewYearLogoAccent() {
  return <span className="new-year-logo-accent relative inline-flex shrink-0 items-center justify-center w-7 h-7" aria-hidden="true"><TreePine className="w-6 h-6" strokeWidth={1.7} /><Sparkles className="new-year-gold absolute -top-1 -right-1 w-3 h-3" /></span>;
}