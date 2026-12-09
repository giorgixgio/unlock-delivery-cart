import { trackFunnel } from "@/lib/funnelTracker";
import { isKeraveVariant } from '@/lib/keratinMaskConfig';
import { drByProductId, drByVariant } from '@/lib/drLandings';
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Phone, CheckCircle2, Check, Gift } from "lucide-react";
import { Product } from "@/lib/constants";
import { buildScratchGiftItems, scratchGiftEligible, SCRATCH_PROMO } from "@/lib/scratchGift";
import { buildFreeGiftItems, getFreeGiftOffer } from '@/lib/freeGiftOffers';
import { linkScratchLead, metaAllowedForPhone, noteTesterPhone, isTesterPhone } from "@/lib/scratchLeads";
import { formatGePhone } from "./ScratchPhoneLine";
import { submitCustomerOrder } from "@/lib/orderService";
import { loadCustomerInfo, saveCustomerInfo } from "@/lib/customerStore";
import { trackPhoneFormViewed, trackPhoneSubmitted } from "@/lib/funnelTracking";
import { trackStockoutAttempt } from "@/lib/metaPixel";
import { consumeIntentionalRepeat } from "@/lib/lastOrderStore";
import { trackEvent } from "@/lib/analytics";
import { cleanPhoneInput, isValidGeorgianMobile } from "@/lib/phoneValidation";
import { STANDARD_SHIPPING_FEE, normalizeOrderAmounts } from "@/lib/orderPricing";
import { roundLandingSubtotal, getQtyDiscountPct, getDiscountedTotal } from "@/lib/landingDiscounts";
import StockoutMessageView from "./StockoutMessageView";



interface CODFormModalProps {
  open: boolean;
  onClose: () => void;
  product: Product;
  quantity: number;
  discountPct: number;
  landingSlug: string;
  landingVariant: string;
  onPhoneOrderCreated: (orderId: string, orderNumber: string, orderTotal: number) => void;
  /** Fired when server returns an existing recent order for this phone+sku. */
  onDuplicateBlocked?: (orderNumber: string, createdAt: string) => void;
  /** Free gift added to the order at 0 ₾ (one per order). */
  giftProduct?: Product | null;
  /** When true, delivery is free for this product's own landing orders (0 ₾ fee). */
  freeShipping?: boolean;
  /** Scratch-card promo: +1 unit of the same product at 0 ₾ (separate gift line). */
  scratchGift?: boolean;
  /** Saved scratch-popup phone: when set with an active gift, the order is placed immediately. */
  oneTapPhone?: string;
}


const CODFormModal = ({
  open,
  onClose,
  product,
  quantity,
  discountPct,
  landingSlug,
  landingVariant,
  onPhoneOrderCreated,
  onDuplicateBlocked,
  giftProduct: configuredGiftProduct,
  freeShipping = false,
  scratchGift = false,
  oneTapPhone = "",
}: CODFormModalProps) => {
  // Only current offers can add a gift, even if a caller retains an old product.
  const giftProduct = getFreeGiftOffer(product.sku) ? configuredGiftProduct : null;
  const bonusActive = scratchGift && scratchGiftEligible(product.sku);

  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [stockoutAttemptId, setStockoutAttemptId] = useState<string | null>(null);
  const [showStockout, setShowStockout] = useState(false);
  const navigate = useNavigate();

  const cleanedPhone = cleanPhoneInput(phone);
  const isValid = isValidGeorgianMobile(cleanedPhone);
  // Only dedicated variants are tagged so existing generic/camera analytics stay identical.
  const variantMeta = isKeraveVariant(landingVariant) || drByProductId(drByVariant(landingVariant)?.productId) ? { landingVariant } : {};
  useEffect(() => { if (open) trackFunnel("form_open", variantMeta); }, [open]);
  useEffect(() => { if (open && isValid) trackFunnel("phone_entered", variantMeta); }, [open, isValid]);
  const showInlineError = touched && !isValid && cleanedPhone.length > 0;

  const unitPrice = product.price;
  const totalBefore = unitPrice * quantity;
  // Standard tiers use the shared price table (exact pack prices such as 3 discs = 29₾).
  const rawSubtotal = discountPct === getQtyDiscountPct(quantity, product.sku)
    ? getDiscountedTotal(unitPrice, quantity, product.sku)
    : roundLandingSubtotal(totalBefore * (1 - discountPct / 100), product.sku);
  const shippingFee = freeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const { subtotal: totalAfter, total: finalOrderTotal } = normalizeOrderAmounts(rawSubtotal, shippingFee);

  // Load saved phone + track form view
  useEffect(() => {
    if (!open) {
      setSuccess(false);
      setShowStockout(false);
      setStockoutAttemptId(null);
      setTouched(false);
      return;
    }
    const saved = loadCustomerInfo();
    if (saved?.phone) setPhone(cleanPhoneInput(saved.phone));
    trackPhoneFormViewed(product.id);
  }, [open]);

  const handleStockoutBranch = async (attemptId?: string | null) => {
    if (attemptId) {
      console.log("[stockout] inserted row id", attemptId);
      setStockoutAttemptId(attemptId);
    }
    // Fire OutOfStockAttempt custom event ONLY — never Purchase/Lead.
    trackStockoutAttempt({
      productId: product.id,
      productName: product.title,
      sku: (product as any).sku ?? null,
      value: totalAfter,
    });
    setShowStockout(true);
  };

  const oneTap = bonusActive && isValidGeorgianMobile(oneTapPhone);
  const autoFired = useRef(false);
  useEffect(() => {
    if (!open) { autoFired.current = false; return; }
    if (oneTap && !autoFired.current) { autoFired.current = true; setPhone(oneTapPhone); void handleSubmit(oneTapPhone); }
  }, [open, oneTap]);

  const handleSubmit = async (override?: string) => {
    setTouched(true);
    const submitPhone = override && isValidGeorgianMobile(override) ? override : cleanedPhone;
    if (!isValidGeorgianMobile(submitPhone)) {
      setError("");
      return;
    }
    noteTesterPhone(submitPhone);

    setSubmitting(true);
    setError("");
    try {
      console.log("Landing page order submit started", {
        route: window.location.pathname,
        productHandle: product.handle,
        productId: product.id,
        sku: product.sku,
        quantity,
      });
      console.log("Resolved product:", {
        product_id: product.id,
        handle: product.handle,
        sku: product.sku,
        stock: product.available,
      });

      saveCustomerInfo({ phone: submitPhone, region: "", address: "" });

      const productSku = product.sku || product.id;
      const intentionalRepeat = consumeIntentionalRepeat(productSku);

      // Create order with status pending_details (phone only, no address)
      const result = await submitCustomerOrder({
        debugLabel: "Landing page order submit",
        intentionalRepeat,
        order: {
          customerName: submitPhone,
          customerPhone: submitPhone,
          items: [
            ...buildScratchGiftItems(product, quantity, bonusActive),
            // Free gift — real order line at 0 ₾ so pickers/courier labels see the SKU
            ...buildFreeGiftItems(giftProduct),
          ],
          subtotal: totalAfter,
          total: finalOrderTotal,
          shippingFee,
          source: "landing_cod",
          landingSlug,
          status: "pending_details",
          ...(bonusActive ? { promo: SCRATCH_PROMO } : {}),
          ...(isTesterPhone(submitPhone) && bonusActive ? { testOrder: true } : {}),
        },
        stockout: {
          productId: product.id,
          productHandle: product.handle ?? null,
          sku: (product as any).sku ?? null,
          productName: product.title,
          phone: submitPhone,
          quantity,
          source: "landing_cod",
          landingPageUrl: window.location.href,
        },
      });

      if (result.kind === "stockout") {
        await handleStockoutBranch(result.attemptId);
        return;
      }

      if (result.kind === "duplicate") {
        // NEVER show error, NEVER fire Purchase. Surface the existing order via
        // the same green RepeatOrderBlock the client-side guard uses.
        trackEvent("duplicate_block_shown", {
          sku: productSku,
          orderNumber: result.orderNumber,
          source: "server",
        });
        onDuplicateBlocked?.(result.orderNumber, result.createdAt);
        onClose();
        return;
      }

      const { order } = result;
      if (bonusActive) void linkScratchLead(order.id);

      // ═══ MAIN CONVERSION: Fire Meta Purchase + PostHog phone_submitted ═══
      trackPhoneSubmitted({
        orderId: order.id,
        orderNumber: order.public_order_number,
        productId: product.id,
        productName: product.title,
        baseValue: totalAfter, // base product value only, no shipping
        landingSlug,
        ...variantMeta,
        skipMeta: !metaAllowedForPhone(submitPhone),
      });

      // Show brief success flash
      setSuccess(true);
      setTimeout(() => {
        onPhoneOrderCreated(order.id, order.public_order_number, totalAfter);
      }, 600);

    } catch (err: any) {
      console.error("Phone order failed:", err);
      setError("შეკვეთა ვერ შეიქმნა. სცადეთ თავიდან.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[80vh] rounded-t-2xl overflow-y-auto pb-8">
        {showStockout ? (
          <>
            <SheetTitle className="sr-only">მარაგი ამოწურულია</SheetTitle>
            <StockoutMessageView
              attemptId={stockoutAttemptId}
              onClose={() => {
                onClose();
                navigate("/");
              }}
            />
          </>
        ) : oneTap && !error ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            {success ? <CheckCircle2 className="w-14 h-14 text-success animate-bounce" /> : <Loader2 className="w-10 h-10 animate-spin text-primary" />}
            <SheetTitle className="text-lg font-extrabold text-foreground">{success ? "✔️ შეკვეთა დაფიქსირდა" : "შეკვეთა ფორმდება..."}</SheetTitle>
            <p className="text-base font-bold text-foreground">📞 {formatGePhone(oneTapPhone)}</p>
            <p className="text-sm font-semibold text-success">+1 საჩუქარი (უფასო) — 0 ₾</p>
          </div>
        ) : success ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <CheckCircle2 className="w-14 h-14 text-success animate-bounce" />
            <p className="text-lg font-extrabold text-foreground">✔️ შეკვეთა დაფიქსირდა</p>
          </div>
        ) : (
          <>
            <SheetTitle className="text-xl font-extrabold text-foreground mb-1">
              შეუკვეთე 1 წუთში
            </SheetTitle>
            <p className="text-sm text-muted-foreground mb-5">მხოლოდ ტელეფონის ნომერი</p>

            {/* Order summary */}
            <div className="bg-accent/40 rounded-xl p-3 mb-5 flex items-center gap-3">
              <img src={product.image} alt={product.title} className="w-14 h-14 rounded-lg object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{product.title}</p>
                <p className="text-xs text-muted-foreground">
                  {product.sku === "stikeri" ? `სულ ${quantity} ცალი` : <>
                    {quantity} ცალი × {unitPrice} ₾
                    {discountPct > 0 && ` (-${discountPct}%)`}
                  </>}
                </p>
              </div>
              <p className="text-lg font-extrabold text-primary">{Number.isInteger(totalAfter) ? totalAfter : totalAfter.toFixed(2)} ₾</p>
            </div>

            {bonusActive && (
              <div className="-mt-3 mb-5 flex items-center justify-between gap-3 rounded-xl border border-success/40 bg-success/10 p-3">
                <p className="flex items-center gap-1 text-base font-bold text-foreground"><Gift className="h-4 w-4 text-success" /> +1 საჩუქარი (უფასო)</p>
                <p className="text-base font-extrabold text-success">0 ₾</p>
              </div>
            )}

            {/* Free gift line */}
            {giftProduct && (
              <div className="-mt-3 mb-5 flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-3">
                <img
                  src={giftProduct.image}
                  alt={giftProduct.title}
                  className="h-12 w-12 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase text-success">
                    <Gift className="h-3 w-3" /> საჩუქარი
                  </p>
                  <p className="truncate text-sm font-bold text-foreground">{giftProduct.title}</p>
                </div>
                <p className="text-base font-extrabold text-success">0 ₾</p>
              </div>
            )}


            {/* Phone field */}
            <div className="mb-4">
              <Label className="text-sm font-bold text-foreground">ტელეფონი</Label>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex items-center gap-1.5 h-12 px-3 bg-muted rounded-lg border border-border text-sm font-semibold text-foreground select-none flex-shrink-0">
                  <span className="text-base">🇬🇪</span>
                  <span>+995</span>
                </div>
                <div className="relative flex-1">
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="5XX XXX XXX"
                    value={cleanedPhone}
                    onChange={(e) => {
                      setPhone(cleanPhoneInput(e.target.value));
                      if (error) setError("");
                    }}
                    onBlur={() => setTouched(true)}
                    className={`h-12 text-base rounded-lg w-full pr-10 ${
                      showInlineError ? "border-destructive focus-visible:ring-destructive" : ""
                    } ${isValid ? "border-success focus-visible:ring-success" : ""}`}
                    autoFocus
                  />
                  {isValid && (
                    <Check className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-success" />
                  )}
                </div>
              </div>
              {showInlineError && (
                <p className="text-sm text-destructive mt-1 font-semibold">
                  შეიყვანე სწორი ნომერი — 9 ციფრი, იწყება 5-ით
                </p>
              )}
              {error && !showInlineError && (
                <p className="text-sm text-destructive mt-1">{error}</p>
              )}
            </div>

            {/* COD badge */}
            <div className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-3 py-2 mb-4">
              <Phone className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold text-foreground">გადახდა მიტანისას — კურიერთან</span>
            </div>

            {/* Delivery line — struck-through when free */}
            <div className="flex items-center justify-between text-sm mb-4 px-1">
              <span className="text-muted-foreground font-semibold">მიწოდება</span>
              {freeShipping ? (
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground line-through">{STANDARD_SHIPPING_FEE} ₾</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">უფასო</span>
                </span>
              ) : (
                <span className="font-semibold text-foreground">{STANDARD_SHIPPING_FEE} ₾</span>
              )}
            </div>

            <Button
              onClick={() => handleSubmit()}
              disabled={submitting || !isValid}
              className="w-full h-14 text-lg font-bold rounded-xl bg-success hover:bg-success/90 text-success-foreground"
              size="lg"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  იგზავნება...
                </>
              ) : (
                "შეუკვეთე"
              )}
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CODFormModal;
