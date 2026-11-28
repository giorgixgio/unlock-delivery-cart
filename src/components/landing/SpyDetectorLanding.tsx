import LandingOrderTrust from './LandingOrderTrust';
import LandingPolicyFaq from './LandingPolicyFaq';
import { landingReference, landingSavings } from '@/lib/landingPresentation';
import LandingOrderButton from '@/components/landing/LandingOrderButton';
import LandingStickyOrder from '@/components/landing/LandingStickyOrder';
import { useInlineOrderVisibility } from '@/hooks/useInlineOrderVisibility';
import { useState, useEffect, memo } from "react";
import logoSrc from "@/assets/logo.png";
import { useSiteBranding } from "@/hooks/useSiteBranding";
import { Product } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import {
  Wifi, Eye, Clock, ShoppingCart,
  Star, ChevronDown, ChevronUp, Radio, Scan, Battery, Smartphone,
  AlertTriangle, MapPin, Car, Hotel, Lock
} from "lucide-react";
import CountdownTimer from "@/components/landing/CountdownTimer";
import LandingQuantitySelector from "@/components/landing/LandingQuantitySelector";
import LandingReviews from "@/components/landing/LandingReviews";
import CODFormModal from "@/components/landing/CODFormModal";
import LandingUpsellSheet from "@/components/landing/LandingUpsellSheet";
import LandingDoneSheet from "@/components/landing/LandingDoneSheet";
import AddressFormModal from "@/components/landing/AddressFormModal";
import { LandingConfig } from "@/hooks/useLandingConfig";
import { getDiscountedTotal, getQtyDiscountPct } from "@/lib/landingDiscounts";
import { STANDARD_SHIPPING_FEE } from "@/lib/orderPricing";
import { trackViewContent } from "@/lib/metaPixel";
import { trackLandingView, trackConfirmationViewed } from "@/lib/funnelTracking";
import { useNavigate } from "react-router-dom";
import RepeatOrderBlock from "@/components/landing/RepeatOrderBlock";
import { readLastOrder, saveLastOrder, markIntentionalRepeat, type LastOrderRecord } from "@/lib/lastOrderStore";
import { trackEvent } from "@/lib/analytics";
import { resolveUpsellEnabled } from "@/hooks/useUpsellsEnabled";

interface SpyDetectorLandingProps {
  product: Product;
  config: LandingConfig;
  landingSlug: string;
  landingVariant: string;
  useCodModal: boolean;
}

const REVIEWS = [
  { name: "ნინო კ.", text: "სასტუმროში ვიყავი და ვიპოვე ფარული კამერა. ეს მოწყობილობა სიცოცხლეს მიხსნის!", rating: 5 },
  { name: "გიორგი მ.", text: "მანქანაში GPS ტრეკერი აღმოვაჩინე. ძალიან მარტივი გამოსაყენებელია.", rating: 5 },
  { name: "მარიამი ს.", text: "ქირავნობის ბინაში შევამოწმე — მშვიდობას არ დავდებ კომპრომისზე.", rating: 5 },
  { name: "დავითი ბ.", text: "ოფისში გამოვიყენე მოსასმენი აპარატურის შესამოწმებლად. სუპერი!", rating: 4 },
  { name: "ლევანი თ.", text: "მეგობარს ვაჩუქე — მოგზაურობისას ყოველთვის თან აქვს.", rating: 5 },
];

const SPECS = [
  { key: "სიხშირის დიაპაზონი", value: "1MHz – 6.5GHz" },
  { key: "ინფრაწითელი LED", value: "12 ცალი" },
  { key: "ბატარეა", value: "25 საათამდე მუშაობა" },
  { key: "წონა", value: "~90 გრ" },
  { key: "ზომა", value: "კომპაქტური, ჯიბის ზომის" },
  { key: "დატენვა", value: "USB Type-C" },
];

const ViewerCount = memo(() => {
  const [count] = useState(() => Math.floor(Math.random() * 60) + 120);
  return (
    <div className="flex items-center gap-1.5 text-xs text-white/60">
      <Eye className="w-3.5 h-3.5" />
      <span><strong className="text-white/90">{count}</strong> ადამიანმა ნახა ბოლო 24 საათში</span>
    </div>
  );
});
ViewerCount.displayName = "ViewerCount";

const LastOrderBadge = memo(() => {
  const [mins] = useState(() => Math.floor(Math.random() * 18) + 2);
  return (
    <div className="flex items-center gap-1.5 text-xs text-white/60">
      <Clock className="w-3.5 h-3.5 text-red-400" />
      <span>ბოლო შეკვეთა <strong className="text-red-400">{mins} წუთის წინ</strong></span>
    </div>
  );
});
LastOrderBadge.displayName = "LastOrderBadge";

const SpyDetectorLanding = ({ product, config: _config, landingSlug, landingVariant }: SpyDetectorLandingProps) => {
  const { logoUrl: siteLogo, siteName } = useSiteBranding();
  const navigate = useNavigate();

  const UNIT_PRICE = product.price;
  const OLD_PRICE = landingReference(UNIT_PRICE, product.compareAtPrice);
  const [selectedQty, setSelectedQty] = useState(1);
  const [specsOpen, setSpecsOpen] = useState(false);

  // Funnel state
  const [codOpen, setCodOpen] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [pendingOrderNumber, setPendingOrderNumber] = useState("");
  const [pendingOrderTotal, setPendingOrderTotal] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState(STANDARD_SHIPPING_FEE);

  const totalPrice = getDiscountedTotal(UNIT_PRICE, selectedQty);
  const qtyDiscountPct = getQtyDiscountPct(selectedQty);
  const DISCOUNT_PCT = landingSavings(totalPrice, OLD_PRICE * selectedQty);
  const [repeatBlocked, setRepeatBlocked] = useState<LastOrderRecord | null>(null);

  useEffect(() => {
    trackViewContent(product);
    trackLandingView({ productId: product.id, productName: product.title, landingType: "spy-detector" });
    const last = readLastOrder(product.sku || product.id);
    if (last) {
      setRepeatBlocked(last);
      trackEvent("duplicate_block_shown", { sku: last.sku, orderNumber: last.orderNumber });
    }
  }, [product.id]);

  const handleReorder = () => {
    markIntentionalRepeat(product.sku || product.id);
    setRepeatBlocked(null);
  };

  const { pageRef, inlineVisible } = useInlineOrderVisibility();
  const handleCTA = () => setCodOpen(true);

  const goToSuccess = (onum: string) => navigate(`/success?order=${onum}`);

  const handlePhoneOrderCreated = (orderId: string, orderNumber: string, orderTotal: number, phone?: string) => {
    setPendingOrderId(orderId);
    setPendingOrderNumber(orderNumber);
    setPendingOrderTotal(orderTotal);
    setCodOpen(false);
    trackConfirmationViewed(orderId, product.id);
    saveLastOrder({
      orderNumber,
      sku: product.sku || product.id,
      productName: product.title,
      phone: phone || "",
      createdAt: Date.now(),
    });
    // NEW ORDER: address first, upsell second.
    setDeliveryFee(STANDARD_SHIPPING_FEE);
    setAddressOpen(true);
  };

  const handleUpsellComplete = (newDeliveryFee: number, newTotal: number) => {
    setDeliveryFee(newDeliveryFee);
    setPendingOrderTotal(newTotal - newDeliveryFee);
    setUpsellOpen(false);
    setDoneOpen(true);
  };

  const handleUpsellSkip = () => { setUpsellOpen(false); setDoneOpen(true); };
  const handleAddressComplete = () => {
    setAddressOpen(false);
    if (resolveUpsellEnabled(undefined, null)) setUpsellOpen(true);
    else goToSuccess(pendingOrderNumber);
  };
  const handleDoneClose = () => setDoneOpen(false);

  const images = (product.images && product.images.length > 0) ? product.images : [product.image];

  return (
    <div ref={pageRef} className="min-h-screen bg-[#0a0a0a] text-white pb-4">
      {/* Urgency banner */}
      <div className="bg-red-600 text-white text-center py-2 px-4">
        <p className="text-xs sm:text-sm font-bold animate-pulse">
          ⚡ მარაგშია მხოლოდ 12 ცალი — შეუკვეთეთ სანამ არ ამოიწურა!
        </p>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#111111] border-b border-white/10 shadow-lg">
        <div className="container max-w-2xl mx-auto px-4 py-3 flex items-center justify-center">
          <img src={siteLogo || logoSrc} alt={siteName} className="h-11 sm:h-12 w-auto max-w-[70vw] object-contain brightness-0 invert" />
        </div>
      </header>

      <div className="container max-w-2xl mx-auto px-4 pt-5 space-y-6">
        {/* HERO */}
        <section className="space-y-4">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#1a1a1a] border border-white/10 shadow-2xl">
            <img src={product.image} alt={product.title} className="w-full h-full object-cover" loading="eager" />
            {DISCOUNT_PCT > 0 && (<div className="absolute top-0 left-0 bg-red-600 text-white text-xs font-extrabold px-4 py-2 rounded-br-2xl">
              -{DISCOUNT_PCT}% ფასდაკლება
            </div>)}
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              დაიცავით თქვენი პირადი სივრცე ნებისმიერ გარემოში
            </h1>
            <p className="text-base text-white/60 leading-relaxed">
              პროფესიონალური დეტექტორი ფარული კამერების, მოსასმენი აპარატურის და GPS ტრეკერების აღმოსაჩენად.
            </p>
          </div>

          {/* Rating */}
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map(s => (
              <Star key={s} className="w-4 h-4 text-yellow-400 fill-yellow-400" />
            ))}
            <span className="text-sm font-bold text-white ml-1">4.9</span>
            <span className="text-xs text-white/50">(347 შეფასება)</span>
          </div>

          {/* Price */}
          <div className="bg-[#1a1a1a] rounded-2xl border border-red-500/30 p-5 space-y-2">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-4xl font-extrabold text-red-500">{totalPrice.toFixed(0)} ₾</span>
              {OLD_PRICE > UNIT_PRICE && <span className="text-xl text-white/40 line-through">{(OLD_PRICE * selectedQty).toFixed(0)} ₾</span>}
              {DISCOUNT_PCT > 0 && <span className="bg-red-600 text-white text-xs font-extrabold px-3 py-1 rounded-full">-{DISCOUNT_PCT}%</span>}
            </div>
            {selectedQty > 1 && (
              <p className="text-xs text-white/50">{selectedQty} ცალი × {UNIT_PRICE}₾</p>
            )}
          </div>

        {/* QUANTITY SELECTOR */}
        <LandingQuantitySelector
          unitPrice={UNIT_PRICE}
          compareAtPrice={product.compareAtPrice}
          selectedQty={selectedQty}
          onSelect={setSelectedQty}
          dark
        />

        <LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} />

        <LandingOrderTrust product={product} />

          {/* Social proof */}
          <div className="flex flex-col gap-1">
            <ViewerCount />
            <LastOrderBadge />
          </div>

          {/* Trust row */}

        </section>

        {/* PROBLEM → SOLUTION */}
        <section className="bg-[#141414] rounded-2xl border border-white/10 p-5 space-y-4">
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            რატომ გჭირდება ეს მოწყობილობა?
          </h2>

          {/* Bullet benefits */}
          <div className="space-y-2.5">
            {[
              "✅ ფარული კამერების აღმოჩენა სასტუმროში, Airbnb-ში",
              "✅ GPS ტრეკერების პოვნა მანქანაში",
              "✅ მოსასმენი აპარატურის შემოწმება ოფისში",
              "✅ კომპაქტური — ჯიბეში ეტევა",
              "✅ მარტივი გამოყენება — ჩართე და სკანირე",
            ].map((b, i) => (
              <p key={i} className="text-sm text-white/80 leading-relaxed">{b}</p>
            ))}
          </div>

          {/* Use cases */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Hotel, text: "სასტუმრო / Airbnb" },
              { icon: Car, text: "ავტომობილი" },
              { icon: Lock, text: "გასახდელი" },
              { icon: MapPin, text: "ოფისი" },
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-3 text-center space-y-2">
                <Icon className="w-6 h-6 text-red-400 mx-auto" />
                <p className="text-xs font-bold text-white">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* KEY FEATURES */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-white text-center">რას აკეთებს?</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Radio, title: "ფართო დიაპაზონი", desc: "1MHz–6.5GHz", color: "text-blue-400" },
              { icon: Scan, title: "ინფრაწითელი სკანირება", desc: "კამერის ლინზების პოვნა", color: "text-red-400" },
              { icon: Smartphone, title: "კომპაქტური ზომა", desc: "ჯიბეში ეტევა", color: "text-emerald-400" },
              { icon: Battery, title: "25 საათი ბატარეა", desc: "ხანგრძლივი მუშაობა", color: "text-amber-400" },
            ].map(({ icon: Icon, title, desc, color }, i) => (
              <div key={i} className="bg-[#1a1a1a] border border-white/10 rounded-xl p-4 space-y-2">
                <Icon className={`w-7 h-7 ${color}`} />
                <p className="text-sm font-extrabold text-white">{title}</p>
                <p className="text-[11px] text-white/50">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-white text-center">როგორ მუშაობს?</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { step: "ჩართე", desc: "დააჭირე ღილაკს", icon: "1" },
              { step: "სკანირე", desc: "შეამოწმე ოთახი", icon: "2" },
              { step: "იპოვე", desc: "აღმოაჩინე საფრთხე", icon: "3" },
            ].map((s, i) => (
              <div key={i} className="bg-[#1a1a1a] rounded-xl border border-white/10 p-4 text-center space-y-2">
                <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center mx-auto text-white font-extrabold text-lg">
                  {s.icon}
                </div>
                <p className="text-sm font-extrabold text-white">{s.step}</p>
                <p className="text-[11px] text-white/50">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <LandingReviews reviews={REVIEWS} dark />
        <LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} />
        <LandingPolicyFaq />

        {/* TECH SPECS */}
        <section>
          <button
            onClick={() => setSpecsOpen(!specsOpen)}
            className="w-full flex items-center justify-between bg-[#1a1a1a] rounded-xl border border-white/10 p-4"
          >
            <span className="text-base font-extrabold text-white flex items-center gap-2">
              <Wifi className="w-4 h-4 text-red-400" />
              ტექნიკური მახასიათებლები
            </span>
            {specsOpen ? <ChevronUp className="w-5 h-5 text-white/50" /> : <ChevronDown className="w-5 h-5 text-white/50" />}
          </button>
          {specsOpen && (
            <div className="bg-[#1a1a1a] border border-t-0 border-white/10 rounded-b-xl p-4 space-y-2 -mt-1">
              {SPECS.map((s, i) => (
                <div key={i} className="flex justify-between items-center py-1.5 border-b border-white/5 last:border-0">
                  <span className="text-sm text-white/50">{s.key}</span>
                  <span className="text-sm font-bold text-white">{s.value}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* COUNTDOWN */}
        <section className="bg-gradient-to-br from-red-900/40 to-[#1a1a1a] rounded-2xl p-5 text-center space-y-3 border border-red-500/20">
          <h2 className="text-xl font-extrabold text-white">⏰ ფასდაკლება სრულდება მალე</h2>
          <div className="inline-block">
            <CountdownTimer minutes={27} />
          </div>
        </section>

        {/* Extra images */}
        {images.length > 1 && (
          <section className="space-y-2">
            <p className="text-sm font-bold text-white">პროდუქტის ფოტოები</p>
            <div className="grid grid-cols-2 gap-2">
              {images.slice(0, 4).map((img, i) => (
                <div key={i} className="aspect-square rounded-xl overflow-hidden bg-[#1a1a1a] border border-white/10">
                  <img src={typeof img === 'string' ? img : ''} alt={`${product.title} ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="pt-8"><LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} /></div>
      </div>

      {/* STICKY CTA */}
      <LandingStickyOrder hidden={inlineVisible} className="fixed bottom-0 left-0 right-0 z-50 bg-[#111111]/95 backdrop-blur-sm border-t border-white/10 p-3 shadow-[0_-4px_30px_rgba(220,38,38,0.15)]">
        <div className="container max-w-2xl mx-auto">
          {repeatBlocked ? (
            <RepeatOrderBlock orderNumber={repeatBlocked.orderNumber} onReorder={handleReorder} />
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <p className="text-xl font-extrabold text-red-500">{totalPrice.toFixed(0)} ₾</p>
                {selectedQty > 1 && (
                  <p className="text-[10px] text-white/40">{selectedQty} ცალი</p>
                )}
              </div>
              <Button
                onClick={handleCTA}
                className="landing-order-button flex-1 h-16 rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 animate-[pulse_3s_ease-in-out_infinite] flex flex-col items-center justify-center gap-0.5 px-4"
                size="lg"
              >
                <span className="flex items-center gap-2 text-lg font-extrabold leading-tight">
                  <ShoppingCart className="w-5 h-5" /> შეუკვეთე ახლა
                </span>
                <span className="text-[11px] font-medium text-white/70 leading-tight">მხოლოდ ტელეფონი</span>
              </Button>
            </div>
          )}
        </div>
      </LandingStickyOrder>

      {/* Modals */}
      <CODFormModal
        open={codOpen}
        onClose={() => setCodOpen(false)}
        product={product}
        quantity={selectedQty}
        discountPct={qtyDiscountPct}
        landingSlug={landingSlug}
        landingVariant={landingVariant}
        onPhoneOrderCreated={handlePhoneOrderCreated}
        onDuplicateBlocked={(orderNumber, createdAt) => {
          const rec = { orderNumber, sku: product.sku || product.id, productName: product.title, phone: "", createdAt: new Date(createdAt).getTime() };
          saveLastOrder(rec);
          setRepeatBlocked(rec);
          setCodOpen(false);
        }}

      />
      <LandingUpsellSheet
        open={upsellOpen}
        onClose={() => { setUpsellOpen(false); setDoneOpen(true); }}
        orderId={pendingOrderId}
        orderNumber={pendingOrderNumber}
        baseProduct={product}
        basePrice={pendingOrderTotal}
        onComplete={handleUpsellComplete}
        onSkip={handleUpsellSkip}
      />
      <LandingDoneSheet
        open={doneOpen}
        onClose={handleDoneClose}
        orderId={pendingOrderId}
        orderNumber={pendingOrderNumber}
        deliveryFee={deliveryFee}
        total={pendingOrderTotal + deliveryFee}
      />
      <AddressFormModal
        open={addressOpen}
        onClose={handleAddressComplete}
        orderId={pendingOrderId}
        orderNumber={pendingOrderNumber}
        orderTotal={pendingOrderTotal}
        deliveryFee={deliveryFee}
        productId={product.id}
        quantity={selectedQty}
        unitPrice={UNIT_PRICE}
        landingSlug={landingSlug}
        onComplete={handleAddressComplete}
      />
    </div>
  );
};

export default SpyDetectorLanding;
