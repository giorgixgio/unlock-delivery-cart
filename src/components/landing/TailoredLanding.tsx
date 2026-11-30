import LandingOrderTrust from './LandingOrderTrust';
import StickyAnnouncementBar from './StickyAnnouncementBar';
import { NewYearLogoAccent } from './NewYearOffer';
import LandingPolicyFaq from './LandingPolicyFaq';
import { landingReference, landingSavings } from '@/lib/landingPresentation';
import LandingOrderButton from '@/components/landing/LandingOrderButton';
import LandingStickyOrder from '@/components/landing/LandingStickyOrder';
import { useInlineOrderVisibility } from '@/hooks/useInlineOrderVisibility';
import { useState, useEffect } from "react";
import logoSrc from "@/assets/logo.png";
import { useSiteBranding } from "@/hooks/useSiteBranding";
import { Product } from "@/lib/constants";
import { useGlobalUpsellsEnabled, resolveUpsellEnabled } from "@/hooks/useUpsellsEnabled";
import { LandingConfig } from "@/hooks/useLandingConfig";
import { getDiscountedTotal, getQtyDiscountPct } from "@/lib/landingDiscounts";
import { STANDARD_SHIPPING_FEE } from "@/lib/orderPricing";
import { ShoppingCart, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import LandingQuantitySelector from "@/components/landing/LandingQuantitySelector";
import LandingReviews from "@/components/landing/LandingReviews";
import LandingBulletDescription from "@/components/landing/LandingBulletDescription";
import LandingSections from "@/components/landing/LandingSections";
import ProductImageSlider from "@/components/landing/ProductImageSlider";
import LandingDealStrip from "@/components/landing/LandingDealStrip";
import ProductPhotoGallery from "@/components/landing/ProductPhotoGallery";
import CODFormModal from "@/components/landing/CODFormModal";
import LandingUpsellSheet from "@/components/landing/LandingUpsellSheet";
import LandingDoneSheet from "@/components/landing/LandingDoneSheet";
import AddressFormModal from "@/components/landing/AddressFormModal";
import { trackViewContent } from "@/lib/metaPixel";
import { trackLandingView, trackConfirmationViewed } from "@/lib/funnelTracking";
import { useNavigate } from "react-router-dom";
import RepeatOrderBlock from "@/components/landing/RepeatOrderBlock";
import { readLastOrder, saveLastOrder, markIntentionalRepeat, type LastOrderRecord } from "@/lib/lastOrderStore";
import { trackEvent } from "@/lib/analytics";

interface TailoredLandingProps {
  product: Product;
  config: LandingConfig;
  landingSlug: string;
  landingVariant: string;
  useCodModal: boolean;
  /** Per-product upsell override. TRUE forces ON even when global is OFF. */
  upsellOverride?: boolean | null;
}

const TailoredLanding = ({ product, config, landingSlug, upsellOverride = null }: TailoredLandingProps) => {
  const { logoUrl: siteLogo, siteName } = useSiteBranding();
  const navigate = useNavigate();
  const { data: globalUpsellsEnabled } = useGlobalUpsellsEnabled();
  const upsellsActive = resolveUpsellEnabled(globalUpsellsEnabled, upsellOverride);

  const [selectedQty, setSelectedQty] = useState(1);

  const oldPrice = landingReference(product.price, product.compareAtPrice);
  const totalPrice = getDiscountedTotal(product.price, selectedQty);
  const qtyDiscountPct = getQtyDiscountPct(selectedQty);
  const discount = landingSavings(totalPrice, oldPrice * selectedQty);

  // Funnel state
  const [codOpen, setCodOpen] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [pendingOrderNumber, setPendingOrderNumber] = useState("");
  const [pendingOrderTotal, setPendingOrderTotal] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState(STANDARD_SHIPPING_FEE);
  const [repeatBlocked, setRepeatBlocked] = useState<LastOrderRecord | null>(null);

  useEffect(() => {
    trackViewContent(product);
    trackLandingView({ productId: product.id, productName: product.title, landingType: "tailored" });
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


  const benefitSections = (config.sections || []).filter((s) => s.type !== "faq");
  const faqSections = (config.sections || []).filter((s) => s.type === "faq");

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

  const afterAddress = () => {
    setAddressOpen(false);
    if (upsellsActive) setUpsellOpen(true);
    else goToSuccess(pendingOrderNumber);
  };

  const handleUpsellComplete = (newDeliveryFee: number, newTotal: number) => {
    setDeliveryFee(newDeliveryFee);
    setPendingOrderTotal(newTotal - newDeliveryFee);
    setUpsellOpen(false);
    setDoneOpen(true);
  };

  const handleUpsellSkip = () => { setUpsellOpen(false); setDoneOpen(true); };
  const handleAddressComplete = () => afterAddress();
  const handleDoneClose = () => setDoneOpen(false);

  return (
    <div ref={pageRef} className="min-h-screen bg-background pb-4">
      <StickyAnnouncementBar />
      {/* Header */}
      <header className="sticky top-9 z-40 bg-card/95 backdrop-blur-sm border-b border-border shadow-sm">
        <div className="container max-w-lg mx-auto px-4 py-3 flex items-center">
          <a href="/" className="p-1.5 -ml-1.5 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </a>
          <div className="mx-auto flex items-center gap-2"><img src={siteLogo || logoSrc} alt={siteName} className="h-7 w-auto max-w-[55vw] object-contain" /><NewYearLogoAccent /></div>
          <div className="w-8" />
        </div>
      </header>

      <div className="container max-w-lg mx-auto px-4 pt-4 space-y-5">

        {/* Hero title */}
        {config.hero_title && (
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-extrabold text-foreground leading-tight">{config.hero_title}</h1>
            {config.hero_subtitle && (
              <p className="text-sm text-muted-foreground">{config.hero_subtitle}</p>
            )}
          </div>
        )}

        {/* Product image */}
        <ProductImageSlider images={product.images || [product.image]} alt={product.title} />

        {/* Deal badge moved BELOW the image so it never covers text baked into product photos */}
        <LandingDealStrip discount={discount} />

        {/* Title + price */}
        <div>
          {!config.hero_title && (
            <>
              <h1 className="text-xl font-extrabold text-foreground leading-tight mb-1">{product.title}</h1>
            </>
          )}
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-3xl font-extrabold text-primary">{totalPrice.toFixed(0)} ₾</span>
            {oldPrice > product.price && <span className="text-lg text-muted-foreground line-through">{(oldPrice * selectedQty).toFixed(0)} ₾</span>}
            {discount > 0 && (
              <span className="bg-deal text-deal-foreground text-xs font-extrabold px-2 py-0.5 rounded">-{discount}%</span>
            )}
          </div>
        </div>

        {/* Quantity selector */}
        <LandingQuantitySelector
          unitPrice={product.price}
          compareAtPrice={product.compareAtPrice}
          selectedQty={selectedQty}
          onSelect={setSelectedQty}
        />

        <LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} />

        <LandingOrderTrust product={product} />

        {/* Trust row */}


        {/* Benefits sections */}
        {benefitSections.length > 0 && <LandingSections sections={benefitSections} />}

        {/* Description as bullets */}
        {product.description && (
          <LandingBulletDescription description={product.description} />
        )}

        <LandingReviews />
        <LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} />
        <LandingPolicyFaq />

        {/* FAQ sections */}
        {faqSections.length > 0 && <LandingSections sections={faqSections} />}

        {/* Photo gallery */}
        <ProductPhotoGallery images={product.images || []} alt={product.title} />
        <div className="pt-8"><LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} /></div>
      </div>

      {/* Sticky CTA */}
      <LandingStickyOrder hidden={inlineVisible} className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-t border-border p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="container max-w-lg mx-auto">
          {repeatBlocked ? (
            <RepeatOrderBlock orderNumber={repeatBlocked.orderNumber} onReorder={handleReorder} />
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <p className="text-xl font-extrabold text-primary">{totalPrice.toFixed(0)} ₾</p>
                {selectedQty > 1 && (
                  <p className="text-[10px] text-muted-foreground">{selectedQty} ცალი</p>
                )}
              </div>
              <Button
                onClick={handleCTA}
                className="landing-order-button flex-1 h-14 text-lg font-bold rounded-xl bg-success hover:bg-success/90 text-success-foreground shadow-lg animate-cta-pulse-success"
                size="lg"
              >
                <ShoppingCart className="w-5 h-5 mr-2" /> შეუკვეთე ახლა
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
        landingVariant="tailored"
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
        unitPrice={product.price}
        landingSlug={landingSlug}
        onComplete={handleAddressComplete}
      />
    </div>
  );
};

export default TailoredLanding;
