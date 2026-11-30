import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cleanPhoneInput } from '@/lib/phoneValidation';
import { normalizeScratchPhone } from '@/lib/scratchLeads';

/** Fraction of silver pixels that must be cleared before the gift is revealed. */
const REVEAL_AT = 0.45;
/** Brush radius in CSS px — big strokes so a few swipes clear it. */
const BRUSH = 46;

/** A gift that is a DIFFERENT product, not an extra unit of the ordered one. */
export interface ScratchPrize {
  /** Small product name shown under the revealed photo, e.g. "შუშის ბოთლების საჭრელი" */
  title: string;
  /** Value the customer gets for free (GEL) */
  valueGel: number;
}

export default function ScratchGiftPopup({ image, onActivate, onClose, initialPhone = '', prize }: { image: string; onActivate: (phone: string) => void | Promise<void>; onClose: () => void; initialPhone?: string; prize?: ScratchPrize }) {
  const valueGel = prize ? `${prize.valueGel} ₾` : '';
  const badgeText = prize ? `🎁 ${valueGel}` : '+1 🎁';
  const [phone, setPhone] = useState(cleanPhoneInput(initialPhone));
  const [busy, setBusy] = useState(false);
  const validPhone = normalizeScratchPhone(phone);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const strokes = useRef(0);
  const innerRef = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    c.width = r.width * dpr; c.height = r.height * dpr;
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, '#9ea3a8'); g.addColorStop(0.35, '#e4e7ea'); g.addColorStop(0.5, '#fbfcfd'); g.addColorStop(0.65, '#d5d9dc'); g.addColorStop(1, '#8d9297');
    ctx.fillStyle = g; ctx.fillRect(0, 0, r.width, r.height);
    for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; ctx.fillRect(Math.random() * r.width, Math.random() * r.height, 2, 1); }
    ctx.fillStyle = '#5b6066'; ctx.font = 'bold 24px "Noto Sans Georgian", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('გადაფხიკე აქ ✨', r.width / 2, r.height / 2 + 7);
    ctx.globalCompositeOperation = 'destination-out';
  }, []);

  const reveal = useCallback(() => {
    if (done) return;
    setDone(true);
    const c = canvas.current; c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    if (innerRef.current) innerRef.current.scrollTop = 0;
    try { confetti({ particleCount: 140, spread: 80, origin: { y: 0.55 }, zIndex: 10001 }); } catch { /* ignore */ }
    try { navigator.vibrate?.(100); } catch { /* ignore */ }
  }, [done]);

  const scratch = (x: number, y: number) => {
    const c = canvas.current, ctx = c?.getContext('2d'); if (!c || !ctx || done) return;
    const r = c.getBoundingClientRect();
    const px = x - r.left, py = y - r.top, prev = last.current;
    ctx.lineCap = 'round'; ctx.lineWidth = BRUSH * 2;
    ctx.beginPath(); if (prev) { ctx.moveTo(prev.x, prev.y); ctx.lineTo(px, py); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(px, py, BRUSH, 0, Math.PI * 2); ctx.fill();
    last.current = { x: px, y: py };
    if (++strokes.current % 6 === 0) check();
  };
  const check = () => {
    const c = canvas.current, ctx = c?.getContext('2d'); if (!c || !ctx || done) return;
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let clear = 0, n = 0;
    for (let i = 3; i < d.length; i += 64) { n++; if (d[i] === 0) clear++; }
    if (n && clear / n >= REVEAL_AT) reveal();
  };

  // Non-passive touch listeners so scratching never scrolls the page.
  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const start = (e: TouchEvent) => { e.preventDefault(); drawing.current = true; setTouched(true); const t = e.touches[0]; scratch(t.clientX, t.clientY); };
    const move = (e: TouchEvent) => { e.preventDefault(); if (!drawing.current) return; const t = e.touches[0]; scratch(t.clientX, t.clientY); };
    const end = () => { drawing.current = false; last.current = null; check(); };
    c.addEventListener('touchstart', start, { passive: false });
    c.addEventListener('touchmove', move, { passive: false });
    c.addEventListener('touchend', end);
    return () => { c.removeEventListener('touchstart', start); c.removeEventListener('touchmove', move); c.removeEventListener('touchend', end); };
  });

  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);

  return (
    <div className="scratch-overlay fixed inset-0 z-[10000] grid place-items-center overflow-y-auto p-3" role="dialog" aria-modal="true" aria-label="სიურპრიზი">
      <div className="scratch-card relative w-full max-w-md rounded-3xl p-[4px]">
        <div ref={innerRef} className={`scratch-inner relative max-h-[calc(100dvh-24px)] overflow-y-auto overflow-x-hidden rounded-[22px] text-center ${done ? 'px-4 pb-4 pt-4' : 'px-4 pb-5 pt-6'}`}>
          <button type="button" onClick={onClose} aria-label="დახურვა" className="scratch-close absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full"><X className="h-5 w-5" /></button>
          {!done ? <>
            <div aria-hidden className="scratch-gift-icon mx-auto mb-1 text-4xl">🎁</div>
            <h2 className="px-7 text-[22px] font-black leading-tight">შენთვის სიურპრიზი გვაქვს!</h2>
            <p className="scratch-sub mt-1.5 text-base font-semibold">გადაფხიკე და ნახე შენი საჩუქარი 👇</p>
          </> : <h2 className="px-8 text-[20px] font-black leading-snug">{prize ? `🎉 გილოცავ! ${valueGel}-იან საჩუქარს მიიღებ უფასოდ` : '🎉 გილოცავ! მიიღებ +1 ცალს საჩუქრად'}</h2>}
          <div className={`relative mx-auto w-full ${done ? 'mt-2.5 max-w-[168px]' : 'mt-3 max-w-[280px]'}`}>
            {!done && (
              <div className="mb-1 flex justify-end">
                <span className="scratch-badge rounded-full px-2.5 py-0.5 text-sm font-black shadow-lg">{badgeText}</span>
              </div>
            )}
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl scratch-frame">
              <img src={image} alt={prize?.title || 'საჩუქარი'} className="h-full w-full object-cover" />
              {!done && <canvas ref={canvas} aria-label="გადასაფხეკი ზედაპირი" className="absolute inset-0 h-full w-full cursor-pointer touch-none"
              onMouseDown={(e) => { drawing.current = true; setTouched(true); scratch(e.clientX, e.clientY); }}
              onMouseMove={(e) => drawing.current && scratch(e.clientX, e.clientY)}
              onMouseUp={() => { drawing.current = false; last.current = null; check(); }}
              onMouseLeave={() => { if (drawing.current) { drawing.current = false; last.current = null; check(); } }} />}
            {!done && !touched && <span aria-hidden className="scratch-finger pointer-events-none absolute left-1/2 top-[62%] text-5xl">👆</span>}
            </div>
            {!done && <span className="scratch-prize mt-1.5 block rounded-xl py-1 text-base font-black">{prize ? prize.title : '+1 ცალი საჩუქრად'}</span>}
          </div>
          {done && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span className="scratch-badge whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-black">{prize ? `🎁 ${valueGel} უფასოდ` : '+1 🎁'}</span>
              <span className="scratch-prize whitespace-nowrap rounded-lg px-2.5 py-0.5 text-xs font-black">{prize ? prize.title : '+1 ცალი საჩუქრად'}</span>
            </div>
          )}
          {done && <div className="mt-3 text-left">
            <label htmlFor="scratch-phone" className="block text-sm font-bold leading-snug">შეიყვანე ნომერი, რომ საჩუქარი შენზე დავაფიქსიროთ</label>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="scratch-close grid h-12 place-items-center rounded-xl px-3 text-base font-bold">🇬🇪 +995</span>
              <Input id="scratch-phone" type="tel" inputMode="numeric" autoComplete="tel" maxLength={9} placeholder="5XX XXX XXX" value={phone}
                onChange={(e) => setPhone(cleanPhoneInput(e.target.value))} className="h-12 flex-1 rounded-xl text-base font-bold text-foreground" />
            </div>
            {phone.length === 9 && !validPhone && <p className="mt-1 text-xs font-semibold text-destructive">შეიყვანე სწორი ნომერი — 9 ციფრი, იწყება 5-ით</p>}
            <Button disabled={!validPhone || busy} onClick={async () => { if (!validPhone) return; setBusy(true); try { await onActivate(validPhone); } finally { setBusy(false); } }} className="scratch-cta mt-3 w-full min-h-[52px] rounded-2xl text-lg font-black">საჩუქრის გააქტიურება</Button>
          </div>}
        </div>
      </div>
    </div>
  );
}
