import { trackFunnel } from "@/lib/funnelTracker";
import { isKeraveVariant } from '@/lib/keratinMaskConfig';
import { drByProductId, drByVariant } from '@/lib/drLandings';
import { useState, useEffect, useRef, type ReactNode } from "react";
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
import OnwayCityPicker from "@/components/OnwayCityPicker";
import { useOnwayCities } from "@/hooks/useOnwayCities";
import { selectedCityValid } from "@/lib/onwayCities";
import { useVisualViewportSheet } from "@/hooks/useVisualViewportSheet";
import { buildNewYearBundleOrderItems, NEW_YEAR_BUNDLE_PRICE, NEW_YEAR_BUNDLE_SLUG } from "@/lib/newYearBundle";



interface CODFormModalProps {
  open: boolean;
  onClose: () => void;
  product: Product;
  quantity: number;
  discountPct: number;
  landingSlug: string;
  landingVariant: string;
  onPhoneOrderCreated: (orderId: string, orderNumber: string, orderTotal: number, phone?: string, details?: { name: string; city: string; cityId: string | null }) => void;
  /** Fired when server returns an existing recent order for this phone+sku. */
  onDuplicateBlocked?: (orderNumber: string, createdAt: string) => void;
  /** Free gifts added as real 0 ₾ lines; the New Year bundle has two. */
  giftProducts?: Array<Product | null>;
  /** Render the existing checkout inline and collect name + exact provider city. */
  inline?: boolean;
  collectNameAndCity?: boolean;
  submitDisabled?: boolean;
  disabledMessage?: string;
  orderDisplay?: { title: string; image: string };
  summaryQuantityLabel?: string;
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
  giftProducts: configuredGiftProducts = [],
  freeShipping = false,
  scratchGift = false,
  oneTapPhone = "",
  inline = false,
  collectNameAndCity = false,
  submitDisabled = false,
  disabledMessage = "",
  orderDisplay,
  summaryQuantityLabel,
}: CODFormModalProps) => {
  // Only current offers can add gifts; the dedicated bundle passes its exact pair.
  const giftProducts = landingSlug === NEW_YEAR_BUNDLE_SLUG
    ? configuredGiftProducts.filter((gift): gift is Product => !!gift)
    : getFreeGiftOffer(product.sku) ? configuredGiftProducts.filter((gift): gift is Product => !!gift).slice(0, 1) : [];
  const bonusActive = scratchGift && scratchGiftEligible(product.sku);

  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [city, setCity] = useState("");
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const { cities, loading: citiesLoading, error: citiesError } = useOnwayCities(inline && open);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [success, setSuccess] = useState(false);
  const [stockoutAttemptId, setStockoutAttemptId] = useState<string | null>(null);
  const [showStockout, setShowStockout] = useState(false);
  const navigate = useNavigate();
  const { style: sheetStyle, compact } = useVisualViewportSheet(open && !inline);

  const cleanedPhone = cleanPhoneInput(phone);
  const isValid = isValidGeorgianMobile(cleanedPhone);
  const detailsValid = !collectNameAndCity || (customerName.trim().length >= 2 && selectedCityValid(cities, selectedCityId, city));
  // Only dedicated variants are tagged so existing generic/camera analytics stay identical.
  const variantMeta = landingVariant === "new-year-bundle" || isKeraveVariant(landingVariant) || drByProductId(drByVariant(landingVariant)?.productId) ? { landingVariant } : {};
  useEffect(() => { if (open) trackFunnel("form_open", variantMeta); }, [open]);
  useEffect(() => { if (open && isValid) trackFunnel("phone_entered", variantMeta); }, [open, isValid]);
  const showInlineError = touched && !isValid && cleanedPhone.length > 0;

  const unitPrice = product.price;
  const totalBefore = unitPrice * quantity;
  // Standard tiers use the shared price table (exact pack prices such as 3 discs = 29₾).
  const rawSubtotal = landingSlug === NEW_YEAR_BUNDLE_SLUG
    ? NEW_YEAR_BUNDLE_PRICE
    : discountPct === getQtyDiscountPct(quantity, product.sku)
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
    if (collectNameAndCity) {
      setCustomerName(saved?.name || "");
      setCity(saved?.region || "");
      setSelectedCityId(null);
    }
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
    if (submitLock.current) return; // a second tap must never send a second order
    setTouched(true);
    if (submitDisabled) { setError(disabledMessage); return; }
    if (collectNameAndCity && !detailsValid) {
      setError(customerName.trim().length < 2 ? "ჩაწერე სახელი და გვარი" : "აირჩიეთ ქალაქი სიიდან");
      return;
    }
    const submitPhone = override && isValidGeorgianMobile(override) ? override : cleanedPhone;
    if (!isValidGeorgianMobile(submitPhone)) {
      setError("");
      return;
    }
    noteTesterPhone(submitPhone);

    submitLock.current = true;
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

      saveCustomerInfo({ name: collectNameAndCity ? customerName.trim() : undefined, phone: submitPhone, region: collectNameAndCity ? city : "", address: "" });

      const productSku = product.sku || product.id;
      const intentionalRepeat = consumeIntentionalRepeat(productSku);

      // Create order with status pending_details (phone only, no address)
      const result = await submitCustomerOrder({
        debugLabel: "Landing page order submit",
        intentionalRepeat,
        order: {
          customerName: collectNameAndCity ? customerName.trim() : submitPhone,
          customerPhone: submitPhone,
          ...(collectNameAndCity ? { city, region: city } : {}),
          items: landingSlug === NEW_YEAR_BUNDLE_SLUG ? buildNewYearBundleOrderItems([product, ...giftProducts]) : [
            ...buildScratchGiftItems(product, quantity, bonusActive),
            // Free gift — real order line at 0 ₾ so pickers/courier labels see the SKU
            ...buildFreeGiftItems(giftProducts),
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
        onPhoneOrderCreated(order.id, order.public_order_number, totalAfter, submitPhone, collectNameAndCity ? { name: customerName.trim(), city, cityId: selectedCityId } : undefined);
      }, 600);

    } catch (err: any) {
      console.error("Phone order failed:", err);
      setError("შეკვეთა ვერ შეიქმნა. სცადეთ თავიდან.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const FormTitle = ({ children, className }: { children: ReactNode; className?: string }) => inline ? <h2 className={className}>{children}</h2> : <SheetTitle className={className}>{children}</SheetTitle>;
  const content = (<>
        {showStockout ? (
          <>
            <FormTitle className="sr-only">მარაგი ამოწურულია</FormTitle>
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
            <FormTitle className="text-lg font-extrabold text-foreground">{success ? "✔️ შეკვეთა დაფიქსირდა" : "შეკვეთა ფორმდება..."}</FormTitle>
            <p className="text-base font-bold text-foreground">📞 {formatGePhone(oneTapPhone)}</p>
            <p className="text-sm font-semibold text-success">+1 საჩუქარი (უფასო) — 0 ₾</p>
          </div>
        ) : success ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <CheckCircle2 className="w-14 h-14 text-success animate-bounce" />
            <p className="text-lg font-extrabold text-foreground">✔️ შეკვეთა დაფიქსირდა</p>
          </div>
        ) : (
          <div className={inline ? undefined : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6"}>
            <FormTitle className="text-xl font-extrabold text-foreground mb-1">
              შეუკვეთე 1 წუთში
            </FormTitle>
            <p className="text-sm text-muted-foreground mb-5">{collectNameAndCity ? "სახელი, ტელეფონი და ქალაქი" : "მხოლოდ ტელეფონის ნომერი"}</p>

            {compact && <p className="mb-3 text-base font-bold text-foreground">{landingSlug === NEW_YEAR_BUNDLE_SLUG ? "საახალწლო ნაკრები — 3 ნივთი" : orderDisplay?.title || product.title} — {totalAfter} ₾</p>}
            <div className={compact ? "hidden" : undefined}>
            {/* Order summary */}
            {landingSlug === NEW_YEAR_BUNDLE_SLUG ? (
              <div className="rounded-xl border border-primary/20 bg-accent/40 p-3 mb-5">
                <p className="text-base font-extrabold text-foreground">საახალწლო ნაკრები — 3 ნივთი</p>
                <div className="my-3 space-y-2">
                  {[product, ...giftProducts].map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <img src={item.image} alt={item.title} className="h-10 w-10 rounded-lg object-cover" />
                      <p className="min-w-0 text-sm font-semibold text-foreground">{item.title}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-primary/20 pt-3">
                  <p className="text-base font-bold text-foreground">ნაკრების ფასი — სამივე ნივთი</p>
                  <p className="shrink-0 text-xl font-extrabold text-primary">{totalAfter} ₾</p>
                </div>
              </div>
            ) : (
            <div className="bg-accent/40 rounded-xl p-3 mb-5 flex items-center gap-3">
              <img src={orderDisplay?.image || product.image} alt={orderDisplay?.title || product.title} className="w-14 h-14 rounded-lg object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{orderDisplay?.title || product.title}</p>
                <p className="text-xs text-muted-foreground">
                  {summaryQuantityLabel || (product.sku === "stikeri" ? `სულ ${quantity} ცალი` : <>
                    {quantity} ცალი × {unitPrice} ₾
                    {discountPct > 0 && ` (-${discountPct}%)`}
                  </>)}
                </p>
              </div>
              <p className="text-lg font-extrabold text-primary">{Number.isInteger(totalAfter) ? totalAfter : totalAfter.toFixed(2)} ₾</p>
            </div>
            )}

            {bonusActive && (
              <div className="-mt-3 mb-5 flex items-center justify-between gap-3 rounded-xl border border-success/40 bg-success/10 p-3">
                <p className="flex items-center gap-1 text-base font-bold text-foreground"><Gift className="h-4 w-4 text-success" /> +1 საჩუქარი (უფასო)</p>
                <p className="text-base font-extrabold text-success">0 ₾</p>
              </div>
            )}

            {/* Free gift lines */}
            {landingSlug !== NEW_YEAR_BUNDLE_SLUG && giftProducts.map((giftProduct) => (
              <div key={giftProduct.id} className="-mt-3 mb-5 flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-3">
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
            ))}
            </div>


            {collectNameAndCity && <div className="mb-4 space-y-4">
              <div>
                <Label htmlFor="new-year-customer-name" className="text-sm font-bold text-foreground">სახელი და გვარი</Label>
                <Input id="new-year-customer-name" autoComplete="name" value={customerName} onChange={(event) => { setCustomerName(event.target.value); if (error) setError(""); }} className="mt-1 h-12 !text-base" placeholder="შენი სახელი და გვარი" />
              </div>
              <div>
                <Label className="text-sm font-bold text-foreground">ქალაქი / რეგიონი</Label>
                <div className="mt-1"><OnwayCityPicker value={city} cities={cities} loading={citiesLoading} selectedId={selectedCityId}
                  onChange={(value) => { setSelectedCityId(null); setCity(value); if (error) setError(""); }}
                  onSelect={(selected) => { setSelectedCityId(selected.id); setCity(selected.name); if (error) setError(""); }}
                  error={citiesError ? "ქალაქების სია ვერ ჩაიტვირთა. სცადეთ თავიდან." : undefined} /></div>
              </div>
            </div>}

            {/* Phone field */}
            <div className="mb-4">
              <Label htmlFor={inline ? "landing-inline-phone" : "landing-popup-phone"} className="text-sm font-bold text-foreground">ტელეფონი</Label>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex items-center gap-1.5 h-12 px-3 bg-muted rounded-lg border border-border text-sm font-semibold text-foreground select-none flex-shrink-0">
                  <span className="text-base">🇬🇪</span>
                  <span>+995</span>
                </div>
                <div className="relative flex-1">
                  <Input
                    id={inline ? "landing-inline-phone" : "landing-popup-phone"}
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

          </div>
        )}
        {!showStockout && !(oneTap && !error) && !success && <div className={inline ? undefined : "shrink-0 border-t border-border bg-background px-6 pt-3"} style={inline ? undefined : { paddingBottom: compact ? 12 : "calc(12px + env(safe-area-inset-bottom))" }}>
            <Button
              onClick={() => handleSubmit()}
              disabled={submitting || submitDisabled || (!inline && !isValid)}
              data-inline-order={inline ? true : undefined}
              className="w-full h-14 text-lg font-bold rounded-xl bg-success hover:bg-success/90 text-success-foreground"
              size="lg"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  იგზავნება...
                </>
              ) : (
                submitDisabled ? disabledMessage : "შეუკვეთე"
              )}
            </Button>
          </div>}
      </>);
  if (inline) return open ? <section id="new-year-bundle-order" aria-label="შეკვეთის ფორმა" className="scroll-mt-24 rounded-2xl border border-primary/25 bg-card p-4 shadow-md">{content}</section> : null;
  return <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
    <SheetContent side="bottom" style={sheetStyle} onOpenAutoFocus={(event) => event.preventDefault()} className="max-h-[80dvh] rounded-t-2xl overflow-hidden p-0 flex flex-col gap-0 transition-none">{content}</SheetContent>
  </Sheet>;
};

export default CODFormModal;
