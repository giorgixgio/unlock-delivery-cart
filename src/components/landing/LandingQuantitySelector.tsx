import { Button } from '@/components/ui/button';
import WoodDiscDeal from './WoodDiscDeal';
import { NewYearOfferTimer } from './NewYearOffer';
import { landingReference, landingSavings } from '@/lib/landingPresentation';
import { Flame, Diamond } from "lucide-react";
import { getDiscountedTotal, getOriginalTotal, getLandingQtyOptions } from "@/lib/landingDiscounts";

interface LandingQuantitySelectorProps {
  unitPrice: number;
  compareAtPrice?: number | null;
  selectedQty: number;
  onSelect: (qty: number) => void;
  /** Dark mode variant for spy-detector style pages */
  dark?: boolean;
  /** SKU for per-product discount overrides */
  sku?: string;
}

const TAGS = [
  { tag: null, tagIcon: null },
  { tag: "პოპულარული", tagIcon: Flame },
  { tag: "საუკეთესო ფასი", tagIcon: Diamond },
];
const optionsFor = (sku?: string) => getLandingQtyOptions(sku).map((qty, i) => ({ qty, label: qty === 3 && getLandingQtyOptions(sku)[0] === 3 ? '3 ცალი · 1 + 2' : `${qty} ცალი`, ...(TAGS[i] ?? TAGS[0]) }));

const LandingQuantitySelector = ({
  unitPrice,
  compareAtPrice,
  selectedQty,
  onSelect,
  dark = false,
  sku,
}: LandingQuantitySelectorProps) => {
  const isFivePieceSet = sku === "999999";
  const isSticker = sku === "stikeri";
  return (
    <div className="space-y-2.5">
      <NewYearOfferTimer />
      <p className={`text-base font-extrabold ${dark ? "text-primary-foreground" : "text-foreground"}`}>
        {isFivePieceSet ? "აირჩიე ნაკრებების რაოდენობა" : "აირჩიე რაოდენობა"}
      </p>
      {getLandingQtyOptions(sku)[0] === 3 && (
        <WoodDiscDeal total={String(getDiscountedTotal(unitPrice, 3, sku))} />
      )}
      <div className="space-y-2">
        {optionsFor(sku).map((opt) => {
          const isSelected = selectedQty === opt.qty;
          const reference = landingReference(unitPrice, compareAtPrice);
          const discountedTotal = getDiscountedTotal(unitPrice, opt.qty, sku);
          const originalTotal = getOriginalTotal(reference, opt.qty);
          const discountPct = landingSavings(discountedTotal, originalTotal);
          const hasDiscount = reference > unitPrice && discountPct > 0;
          const perUnit = opt.qty > 1 ? `${Math.round(discountedTotal / opt.qty)}₾ / ${isFivePieceSet ? "ნაკრები" : "ცალი"}` : undefined;

          return (
            <Button
              type="button"
              variant="outline"
              role="radio"
              aria-checked={isSelected}
              key={opt.qty}
              onClick={() => onSelect(opt.qty)}
              className={`relative h-auto whitespace-normal w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                isSelected
                  ? dark
                    ? "border-red-500 bg-red-500/10 shadow-lg shadow-red-500/20 ring-1 ring-red-500/30"
                    : "border-primary bg-primary/5 shadow-lg shadow-primary/20 ring-1 ring-primary/30"
                  : dark
                    ? "border-white/10 bg-white/5 hover:border-white/20"
                    : "border-border bg-card hover:border-primary/30"
              }`}
            >
              {/* Left: radio + label */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                    isSelected
                      ? dark
                        ? "border-red-500 bg-red-500/20"
                        : "border-primary bg-primary/20"
                      : dark
                        ? "border-white/30"
                        : "border-muted-foreground/30"
                  }`}
                >
                  {isSelected && (
                    <div
                      className={`w-3 h-3 rounded-full ${
                        dark ? "bg-red-500" : "bg-primary"
                      }`}
                    />
                  )}
                </div>
                <div className="text-left">
                  <span
                    className={`font-bold text-base ${
                      dark ? "text-primary-foreground" : "text-foreground"
                    }`}
                  >
                    {isSticker ? `სულ ${opt.qty} ცალი` : isFivePieceSet ? `${opt.qty} ნაკრები` : opt.label}
                  </span>
                  {isSticker && opt.qty > 1 && (
                    <p className="mt-1 text-base font-bold text-primary">
                      {opt.qty - 1} + 1 საჩუქრად
                    </p>
                  )}
                  {isFivePieceSet && (
                    <p className={`text-sm font-medium mt-0.5 ${dark ? "text-white/70" : "text-muted-foreground"}`}>
                      {opt.qty} × 5 = {opt.qty * 5} ცალი
                    </p>
                  )}
                  {perUnit && !isSticker && (
                    <p
                      className={`text-xs mt-0.5 ${
                        dark ? "text-white/50" : "text-muted-foreground"
                      }`}
                    >
                      {perUnit}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: price */}
              <div className="text-right flex items-baseline gap-1.5">
                {hasDiscount && !isSticker && (
                  <span
                    className={`text-xs line-through ${
                      dark ? "text-white/30" : "text-muted-foreground"
                    }`}
                  >
                    {originalTotal.toFixed(0)}₾
                  </span>
                )}
                <span
                  className={`font-extrabold text-lg ${
                    dark ? "text-red-400" : "text-primary"
                  }`}
                >
                    {Number(discountedTotal.toFixed(2))}₾
                </span>
                {hasDiscount && !isSticker && (
                  <span className="text-[10px] font-bold text-white bg-red-500 rounded px-1 py-0.5">
                    -{discountPct}%
                  </span>
                )}
              </div>

              {/* Tag badge */}
              {opt.tag && !isSticker && (
                <span
                  className={`absolute -top-2.5 right-3 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                    opt.qty === 2
                      ? "bg-orange-500 text-white"
                      : "bg-gradient-to-r from-blue-500 to-purple-500 text-white"
                  }`}
                >
                  {opt.tagIcon && <opt.tagIcon className="w-3 h-3" />}
                  {opt.tag}
                </span>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default LandingQuantitySelector;
