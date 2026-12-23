import LandingOrderTrust from '@/components/landing/LandingOrderTrust';
import { NewYearLogoAccent, NewYearOfferTimer } from '@/components/landing/NewYearOffer';
import LandingPolicyFaq from '@/components/landing/LandingPolicyFaq';
import { landingReference, landingSavings } from '@/lib/landingPresentation';
import LandingOrderButton from '@/components/landing/LandingOrderButton';
import LandingStickyOrder from '@/components/landing/LandingStickyOrder';
import { useInlineOrderVisibility } from '@/hooks/useInlineOrderVisibility';
import { trackFunnel } from "@/lib/funnelTracker";
import { withPriceTest } from "@/lib/priceTests";
import { lazyWithRetry } from "@/lib/deployGuard";
import { useMemo, useEffect, useState, lazy, Suspense, useRef } from "react";
import logoSrc from "@/assets/logo.png";
import { useSiteBranding } from "@/hooks/useSiteBranding";
import { useParams, useNavigate } from "react-router-dom";
import { useLandingProduct, useProducts, useProductsBySkus, useStorefrontProducts } from "@/hooks/useProducts";
import { useLandingPage } from "@/contexts/LandingPageContext";
import { useLandingConfig } from "@/hooks/useLandingConfig";
import { useGlobalUpsellsEnabled, resolveUpsellEnabled, isLandingOfferAllowed } from "@/hooks/useUpsellsEnabled";
import { Product } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { ShoppingCart, ArrowLeft, Gift, Truck } from "lucide-react";
import { getDemoBadges } from "@/lib/demoData";
import { getDiscountedTotal, getQtyDiscountPct } from "@/lib/landingDiscounts";
import { STANDARD_SHIPPING_FEE } from "@/lib/orderPricing";
import ProductImageSlider from "@/components/landing/ProductImageSlider";
import LandingDealStrip from "@/components/landing/LandingDealStrip";
import ProductBenefitBadges from "@/components/landing/ProductBenefitBadges";
import StickyAnnouncementBar from "@/components/landing/StickyAnnouncementBar";
import LandingReviews from "@/components/landing/LandingReviews";
import LandingBulletDescription from "@/components/landing/LandingBulletDescription";
import LandingQuantitySelector from "@/components/landing/LandingQuantitySelector";
import CODFormModal from "@/components/landing/CODFormModal";
import LandingUpsellSheet from "@/components/landing/LandingUpsellSheet";
import LandingDoneSheet from "@/components/landing/LandingDoneSheet";
import AddressFormModal from "@/components/landing/AddressFormModal";

import { Skeleton } from "@/components/ui/skeleton";
import TailoredLanding from "@/components/landing/TailoredLanding";
import WrenchLanding from "@/components/landing/WrenchLanding";
import { trackViewContent } from "@/lib/metaPixel";
import { trackLandingView, trackConfirmationViewed } from "@/lib/funnelTracking";
import RepeatOrderBlock from "@/components/landing/RepeatOrderBlock";
import { readLastOrder, saveLastOrder, markIntentionalRepeat, type LastOrderRecord } from "@/lib/lastOrderStore";
import { trackEvent } from "@/lib/analytics";
import SingleUpsellSheet from "@/components/landing/SingleUpsellSheet";
import { getSingleUpsellOffer } from "@/lib/singleUpsellOffers";
import OnePlusOneOffer from "@/components/landing/OnePlusOneOffer";
import FreeGiftCard from "@/components/landing/FreeGiftCard";
import { getFreeGiftOffer } from "@/lib/freeGiftOffers";
import { getDefaultLandingQty } from "@/lib/landingDiscounts";
import { OnePlusTwoBadge } from "@/components/landing/WoodDiscDeal";
import { activateScratchGift, readScratch, scratchGiftEligible } from "@/lib/scratchGift";
import { useScratchTrigger } from "@/hooks/useScratchTrigger";
import ScratchGiftPopup from "@/components/landing/ScratchGiftPopup";
import { applyScratchTestParam, isScratchTester, readSavedScratchPhone, submitScratchLead } from "@/lib/scratchLeads";
import ProductDemoGif from "@/components/landing/ProductDemoGif";
import ProductPromoImage from "@/components/landing/ProductPromoImage";
import SkuUrgencyTimer from "@/components/landing/SkuUrgencyTimer";
import StockLimitedPriceBadge from "@/components/landing/StockLimitedPriceBadge";
import BumpOfferModal from "@/components/landing/BumpOfferModal";
import { getProductLandingMedia } from "@/lib/productLandingMedia";
import type { BumpConfig } from "@/hooks/useLandingConfig";
import { usesVacuumPresentation, vacuumConfig } from '@/lib/vacuumLandingConfig';
import { CAMERA_BUMP, CAMERA_HANDLE, CAMERA_VARIANT, usesCameraPresentation } from '@/lib/miniCameraConfig';
const MiniCameraLanding = lazyWithRetry(() => import('@/components/landing/MiniCameraLanding'));
import { drBySlug, drFor, type DrLanding } from '@/lib/drLandings';
import { resolveSatoriConfig, satoriBump, satoriPreviewMode, type SatoriConfig } from '@/lib/satoriKnifeConfig';
import { resolveWoodDiscConfig, woodDiscBump, type WoodDiscConfig } from '@/lib/woodDiscConfig';
const WoodDiscLanding = lazyWithRetry(() => import('@/components/landing/WoodDiscLanding'));
const SatoriKnifeLanding = lazyWithRetry(() => import('@/components/landing/SatoriKnifeLanding'));
import { keraveBySlug, keraveFor, keratinBump, keratinPreviewMode, resolveKeratinConfig, type KeraveProduct, type KeratinMaskConfig } from '@/lib/keratinMaskConfig';
import { bumpLineTotal } from '@/lib/bumpPricing';
import { NEW_YEAR_BUNDLE_SKUS, NEW_YEAR_BUNDLE_BASE_HANDLE, NEW_YEAR_BUNDLE_SLUG, newYearBundleDisplayRemaining, resolveNewYearBundleProducts, type NewYearBundlePresentation } from '@/lib/newYearBundle';
import { getNewYearBundleHeroSources } from '@/lib/newYearBundleHero';
const KeratinMaskLanding = lazyWithRetry(() => import('@/components/landing/KeratinMaskLanding'));
const NewYearBundleLanding = lazyWithRetry(() => import('@/components/landing/NewYearBundleLanding'));



const ProductLanding = () => {
  const { slug } = useParams();
  const { landingSlug } = useLandingPage();
  const isNewYearBundle = slug === NEW_YEAR_BUNDLE_SLUG;

  const lookup = useMemo(() => {
    if (!slug) return {};
    if (isNewYearBundle) return { handle: NEW_YEAR_BUNDLE_BASE_HANDLE };
    const kerave = keraveBySlug(slug);
    if (kerave) return { id: kerave.productId };
    const dr = drBySlug(slug);
    if (dr?.productId) return { id: dr.productId };
    return { handle: slug === 'mini-camera' ? CAMERA_HANDLE : slug, slug };
  }, [slug]);

  const { data: product, isLoading, isFetching, isPlaceholderData } = useLandingProduct(lookup);
  const { data: bundleCatalog, isLoading: bundleCatalogLoading, isFetching: bundleCatalogFetching } = useProductsBySkus(NEW_YEAR_BUNDLE_SKUS, isNewYearBundle);
  const bundleProducts = useMemo(() => isNewYearBundle ? resolveNewYearBundleProducts(bundleCatalog) : null, [isNewYearBundle, bundleCatalog]);
  const { data: bundleCatalogProduct } = useLandingProduct({ handle: isNewYearBundle ? NEW_YEAR_BUNDLE_SLUG : null });

  const { data: landingConfig, isLoading: configLoading } = useLandingConfig(
    isNewYearBundle ? slug : product?.handle || slug
  );
  const bundleHeroImage = bundleCatalogProduct?.image && bundleCatalogProduct.image !== "/placeholder.svg"
    ? bundleCatalogProduct.image
    : landingConfig?.landing_config?.new_year_bundle?.hero_image;

  // Preload before the presentation chunk mounts so the mobile hero starts with the data.
  useEffect(() => {
    if (!isNewYearBundle || !bundleHeroImage) return;
    const sources = getNewYearBundleHeroSources(bundleHeroImage);
    const href = sources?.src ?? bundleHeroImage;
    const alreadyPreloaded = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]'))
      .some((link) => link.getAttribute("href") === href);
    if (alreadyPreloaded) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = href;
    link.setAttribute("fetchpriority", "high");
    if (sources) {
      link.setAttribute("imagesrcset", sources.srcSet);
      link.setAttribute("imagesizes", sources.sizes);
    }
    document.head.appendChild(link);
  }, [isNewYearBundle, bundleHeroImage]);

  // A cached (possibly older) catalog may not contain a newly added product yet —
  // keep showing the skeleton until the fresh catalog arrives before saying "not found".
  const awaitingFresh = !product && (isPlaceholderData || isFetching);
  if (isLoading || configLoading || awaitingFresh || (isNewYearBundle && !bundleProducts && (bundleCatalogLoading || bundleCatalogFetching))) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-lg mx-auto px-4 pt-8 space-y-4">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-lg text-muted-foreground">პროდუქტი ვერ მოიძებნა</p>
      </div>
    );
  }

  if (isNewYearBundle) {
    if (!bundleProducts) return <div className="min-h-screen bg-background flex items-center justify-center px-4 text-center"><p className="text-lg text-muted-foreground">ნაკრები დროებით მიუწვდომელია</p></div>;
    return <Suspense fallback={<div className="min-h-screen bg-background" />}><GenericLanding product={product} landingSlug={NEW_YEAR_BUNDLE_SLUG} upsellOverride={false} onePlusOneEnabled={false} offerTimerMinutes={59} presentation={{ type: "new-year-bundle", products: bundleProducts, heroImage: bundleHeroImage }} /></Suspense>;
  }

  // Price split tests apply to the product's own landing only, never to the bundle above.
  const shownProduct = withPriceTest(product);
  const keraveEntry = keraveFor(slug, product.id);
  if (keraveEntry) {
    return <Suspense fallback={<div className="min-h-screen bg-background" />}><GenericLanding product={shownProduct} landingSlug={landingSlug || slug || ''} upsellOverride={null} onePlusOneEnabled={false} offerTimerMinutes={59} keratinConfig={landingConfig?.landing_config?.[keraveEntry.configKey]} keraveEntry={keraveEntry} /></Suspense>;
  }
  const drEntry = drFor(slug, product.id);
  if (drEntry) {
    return <Suspense fallback={<div className="min-h-screen bg-background" />}><GenericLanding product={shownProduct} landingSlug={landingSlug || slug || ''} upsellOverride={null} onePlusOneEnabled={false} offerTimerMinutes={59} satoriConfig={drEntry.key === 'satori' ? landingConfig?.landing_config?.satori_knife : undefined} woodDiscConfig={drEntry.key === 'wood-disc' ? landingConfig?.landing_config?.wood_disc : undefined} drEntry={drEntry} /></Suspense>;
  }
  // Custom spy detector landing
  if (usesVacuumPresentation(product.sku)) {
    return <Suspense fallback={<div className="min-h-screen bg-background" />}><GenericLanding product={shownProduct} landingSlug={landingSlug || slug || ''} upsellOverride={landingConfig?.landing_upsell_enabled ?? null} onePlusOneEnabled={false} offerTimerMinutes={59} cameraConfig={vacuumConfig(product.images.length ? product.images : [product.image])} cameraPresentation /></Suspense>;
  }
  if (usesCameraPresentation(slug, product.sku)) {
    return <Suspense fallback={<div className="min-h-screen bg-background" />}><GenericLanding product={shownProduct} landingSlug={landingSlug || slug || ''} upsellOverride={landingConfig?.landing_upsell_enabled ?? null} onePlusOneEnabled={slug === 'mini-camera' ? false : landingConfig?.offer_1plus1_enabled ?? false} offerTimerMinutes={slug === 'mini-camera' ? 59 : landingConfig?.offer_timer_minutes ?? 59} cameraConfig={landingConfig?.landing_config?.mini_camera} cameraPresentation /></Suspense>;
  }
  if (landingConfig && landingConfig.landing_variant === "custom-spy-detector") {
    const SpyDetectorLanding = lazy(() => import("@/components/landing/SpyDetectorLanding"));
    return (
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <SpyDetectorLanding
          product={shownProduct}
          config={landingConfig.landing_config || {}}
          landingSlug={landingSlug || slug || ""}
          landingVariant={landingConfig.landing_variant}
          useCodModal={landingConfig.landing_use_cod_modal}
        />
      </Suspense>
    );
  }

  // Custom wrench landing
  if (landingConfig && landingConfig.landing_variant === "custom-wrench") {
    return (
      <WrenchLanding
        product={shownProduct}
        config={landingConfig.landing_config || {}}
        landingSlug={landingSlug || slug || ""}
        landingVariant={landingConfig.landing_variant}
        useCodModal={landingConfig.landing_use_cod_modal}
      />
    );
  }

  // If tailored config exists, render TailoredLanding
  if (landingConfig && landingConfig.landing_variant.startsWith("tailored")) {
    return (
      <TailoredLanding
        product={shownProduct}
        config={landingConfig.landing_config || {}}
        landingSlug={landingSlug || slug || ""}
        landingVariant={landingConfig.landing_variant}
        useCodModal={landingConfig.landing_use_cod_modal}
        upsellOverride={landingConfig.landing_upsell_enabled}
      />
    );
  }

  // Generic landing (existing behavior)
  return (
    <GenericLanding
      product={shownProduct}
      landingSlug={landingSlug || slug || ""}
      upsellOverride={landingConfig?.landing_upsell_enabled ?? null}
      onePlusOneEnabled={landingConfig?.offer_1plus1_enabled ?? false}
      offerTimerMinutes={landingConfig?.offer_timer_minutes ?? 59}
    />
  );
};

/** Generic landing page — phone-first funnel */
const GenericLanding = ({
  product,
  landingSlug,
  upsellOverride,
  onePlusOneEnabled,
  offerTimerMinutes,
  cameraConfig,
  cameraPresentation = false,
  keratinConfig,
  keraveEntry,
  satoriConfig,
  woodDiscConfig,
  drEntry,
  presentation,
}: {
  product: Product;
  landingSlug: string;
  upsellOverride: boolean | null;
  onePlusOneEnabled: boolean;
  offerTimerMinutes: number;
  cameraConfig?: import('@/lib/miniCameraConfig').MiniCameraConfig;
  cameraPresentation?: boolean;
  keratinConfig?: Partial<KeratinMaskConfig>;
  keraveEntry?: KeraveProduct;
  satoriConfig?: Partial<SatoriConfig>;
  woodDiscConfig?: Partial<WoodDiscConfig>;
  drEntry?: DrLanding;
  presentation?: NewYearBundlePresentation;
}) => {
  const bundlePresentation = presentation?.type === "new-year-bundle" ? presentation : null;
  const keratinPresentation = !!keraveEntry;
  const satoriPresentation = drEntry?.key === 'satori';
  const woodPresentation = drEntry?.key === 'wood-disc';
  const wCfg = useMemo(() => resolveWoodDiscConfig(woodDiscConfig), [woodDiscConfig]);
  const sCfg = useMemo(() => resolveSatoriConfig(satoriConfig), [satoriConfig]);

  const { logoUrl: siteLogo, siteName } = useSiteBranding();
  const navigate = useNavigate();
  const { data: globalUpsellsEnabled } = useGlobalUpsellsEnabled();

  // Per-product single-item offer (shown right after phone submit)
  // Per-product single-item offer. SKU 002 (camera) has none: its funnel ends at
  // the address step — the GPS-tracker (0011) offer was removed on request.
  const kCfg = useMemo(() => resolveKeratinConfig(keratinConfig, keraveEntry?.defaults), [keratinConfig, keraveEntry]);
  const needsKeratinCatalog = !!(keratinPresentation && kCfg.upsell.enabled && kCfg.upsell.product_id);
  const staticSingleOffer = !keratinPresentation && !bundlePresentation ? getSingleUpsellOffer(product.sku) : null;
  const giftOffer = bundlePresentation ? null : getFreeGiftOffer(product.sku);
  const needsMultiUpsell =
    !staticSingleOffer && !needsKeratinCatalog && resolveUpsellEnabled(globalUpsellsEnabled, upsellOverride, cameraPresentation || keratinPresentation || satoriPresentation || woodPresentation);
  const needsCatalog = needsKeratinCatalog || !!staticSingleOffer || !!giftOffer || needsMultiUpsell;
  const { data: storefrontProducts = [] } = useStorefrontProducts({ enabled: needsCatalog });
  const { data: catalogProducts = [] } = useProducts({ enabled: needsCatalog });

  const keratinUpsellProduct = useMemo(
    () => (keratinPresentation && kCfg.upsell.enabled && kCfg.upsell.product_id ? catalogProducts.find((p) => p.id === kCfg.upsell.product_id && p.id !== product.id) ?? null : null),
    [keratinPresentation, kCfg, catalogProducts, product.id]
  );
  const singleOffer = keratinPresentation
    ? (keratinUpsellProduct ? { offerSku: String(keratinUpsellProduct.sku ?? keratinUpsellProduct.id), offerPrice: kCfg.upsell.price, compareAtPrice: kCfg.upsell.compare_at, timerSeconds: 180, headline: kCfg.upsell.headline, subline: kCfg.upsell.subline, bullets: ['იგივე მიტანა — დამატებითი გადასახადის გარეშე', 'იხდი კურიერთან მიღებისას'] } : null)
    : staticSingleOffer;

  const singleOfferProduct = useMemo(
    () => (keratinPresentation ? keratinUpsellProduct : singleOffer ? storefrontProducts.find((p) => String(p.sku) === singleOffer.offerSku) ?? null : null),
    [singleOffer, storefrontProducts, keratinPresentation, keratinUpsellProduct]
  );
  const singleOfferActive = !bundlePresentation && !!singleOffer && isLandingOfferAllowed(product.id, singleOfferProduct?.id);

  // Pre-selected free gift for every order of this SKU
  const giftProduct = useMemo(
    () => {
      if (!giftOffer) return null;
      const gift = catalogProducts.find((p) => String(p.sku) === giftOffer.giftSku);
      if (!gift) return null;
      return giftOffer.image ? { ...gift, image: giftOffer.image } : gift;
    },
    [giftOffer, catalogProducts]
  );

  // When a single offer is configured, the generic multi-product upsell is disabled.
  // The camera presentation passes `blocked`, so its funnel ends at the address step.
  const upsellsActive =
    !singleOfferActive && resolveUpsellEnabled(globalUpsellsEnabled, upsellOverride, cameraPresentation || keratinPresentation || satoriPresentation || woodPresentation);



  const oldPrice = landingReference(product.price, product.compareAtPrice);
  const badges = getDemoBadges(product.id);

  const [selectedQty, setSelectedQty] = useState(() => getDefaultLandingQty(product.sku));
  const showGiftBlocks = !!giftOffer && !!giftProduct;
  // Scratch-card +1 gift (wood disc only; never test SKUs). Persisted per visitor.
  const scratchEligible = scratchGiftEligible(product.sku) && !cameraPresentation && !satoriPresentation && !keratinPresentation;
  const genericScratch = scratchEligible && !woodPresentation;
  const priceAnchor = useRef<HTMLDivElement>(null);
  // Tester device (owner number or ?scratch_test=1): popup every load, gift resets each load.
  const [scratchTester] = useState(() => scratchEligible && (applyScratchTestParam(window.location.search) || isScratchTester()));
  const [scratchActive, setScratchActive] = useState(() => scratchEligible && !scratchTester && readScratch().active);
  const [scratchPhone, setScratchPhone] = useState(() => (scratchEligible ? readSavedScratchPhone() : null) || "");
  const [genericPopup, setGenericPopup] = useScratchTrigger(genericScratch && !scratchActive, priceAnchor, scratchTester);
  const handleScratchActivate = async (phone: string) => {
    await submitScratchLead(phone, landingSlug);
    activateScratchGift();
    setScratchPhone(phone);
    setScratchActive(true);
  };
  /** One-tap checkout: saved scratch phone + active gift → order immediately, no phone step. */
  const oneTapPhone = scratchEligible && scratchActive && scratchPhone ? scratchPhone : "";

  // 1+1 offer: 2 units for the price of one (50% off the 2-unit total)
  const effectiveQty = onePlusOneEnabled ? 2 : selectedQty;
  const qtyDiscountPct = onePlusOneEnabled ? 50 : getQtyDiscountPct(selectedQty, product.sku);
  const totalPrice = onePlusOneEnabled
    ? product.price
    : getDiscountedTotal(product.price, selectedQty, product.sku);


  const discount = landingSavings(totalPrice, oldPrice * effectiveQty);

  // Funnel state
  const [codOpen, setCodOpen] = useState(false);
  const [bumpOpen, setBumpOpen] = useState(false);
  const [singleUpsellOpen, setSingleUpsellOpen] = useState(false);
  const [upsellOpen, setUpsellOpen] = useState(false);

  const [addressOpen, setAddressOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [pendingOrderNumber, setPendingOrderNumber] = useState("");
  const [pendingOrderTotal, setPendingOrderTotal] = useState(0);
  const [pendingCity, setPendingCity] = useState<{ name: string; id: string | null }>({ name: "", id: null });
  const [deliveryFee, setDeliveryFee] = useState(STANDARD_SHIPPING_FEE);
  const [repeatBlocked, setRepeatBlocked] = useState<LastOrderRecord | null>(null);
  const hasStockLimitedPrice = product.sku === "G888-T4656-0016";
  const landingMedia = getProductLandingMedia(product.sku);
  // Bump funnel (phone → bump → address → optional single upsell): camera and the KERAVÉ landing.
  const hasSku002QuantityOffer = String(product.sku) === "002" || keratinPresentation || satoriPresentation || woodPresentation;
  const sku002BumpConfig: BumpConfig = woodPresentation ? woodDiscBump(wCfg) : keratinPresentation ? keratinBump(kCfg) : satoriPresentation ? satoriBump(sCfg) : CAMERA_BUMP;
  const landingVariantTag = bundlePresentation ? 'new-year-bundle' : keraveEntry ? keraveEntry.variant : drEntry ? drEntry.variant : landingSlug === 'mini-camera' ? CAMERA_VARIANT : 'generic';

  useEffect(() => { trackFunnel("landing_view", { ...(keraveEntry ? { landingVariant: keraveEntry.variant } : drEntry ? { landingVariant: drEntry.variant } : {}), ...(product.priceTestTag ? { price_test: product.priceTestTag } : {}) }); }, []);
  useEffect(() => {
    trackViewContent(product);
    trackLandingView({ productId: product.id, productName: product.title, landingType: landingVariantTag });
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
  const handleCTA = () => {
    setCodOpen(true);
  };

  const goToSuccess = (orderNumber: string) => navigate(`/success?order=${orderNumber}`);

  const handlePhoneOrderCreated = (orderId: string, orderNumber: string, orderTotal: number, phone?: string, details?: { name: string; city: string; cityId: string | null }) => {
    setPendingOrderId(orderId);
    setPendingOrderNumber(orderNumber);
    setPendingOrderTotal(orderTotal);
    if (details) setPendingCity({ name: details.city, id: details.cityId });
    setCodOpen(false);
    trackConfirmationViewed(orderId, product.id);
    saveLastOrder({
      orderNumber,
      sku: product.sku || product.id,
      productName: product.title,
      phone: phone || "",
      createdAt: Date.now(),
    });
    // NEW ORDER: single offer (if configured) → address → done.
    setDeliveryFee(STANDARD_SHIPPING_FEE);
    if (hasSku002QuantityOffer && effectiveQty < 2) setBumpOpen(true);
    else if (hasSku002QuantityOffer) setAddressOpen(true);
    else if (singleOfferActive) setSingleUpsellOpen(true);
    else setAddressOpen(true);
  };

  const handleBumpDone = (accepted: boolean) => {
    if (accepted) setPendingOrderTotal((current) => current + bumpLineTotal(product.price, sku002BumpConfig));
    setBumpOpen(false);
    if (hasSku002QuantityOffer) setAddressOpen(true);
    else if (singleOfferActive) setSingleUpsellOpen(true);
    else setAddressOpen(true);
  };

  const handleSingleUpsellDone = (_accepted: boolean, newSubtotal: number) => {
    setPendingOrderTotal(newSubtotal);
    setSingleUpsellOpen(false);
    if (hasSku002QuantityOffer) setDoneOpen(true);
    else setAddressOpen(true);
  };


  const afterAddress = (onum: string) => {
    setAddressOpen(false);
    if (hasSku002QuantityOffer && singleOfferActive) setSingleUpsellOpen(true);
    else if (upsellsActive) setUpsellOpen(true);
    else goToSuccess(onum);
  };

  const handleUpsellComplete = (newDeliveryFee: number, newTotal: number) => {
    setDeliveryFee(newDeliveryFee);
    setPendingOrderTotal(newTotal - newDeliveryFee);
    setUpsellOpen(false);
    setDoneOpen(true);
  };

  const handleUpsellSkip = () => { setUpsellOpen(false); setDoneOpen(true); };
  const handleAddressComplete = () => afterAddress(pendingOrderNumber);
  const handleDoneClose = () => setDoneOpen(false);

  const bundleGiftProducts = bundlePresentation ? bundlePresentation.products.filter((item) => item.sku !== "dana") : giftProduct ? [giftProduct] : [];
  const bundleDisplayRemaining = bundlePresentation ? newYearBundleDisplayRemaining() : null;
  const checkoutForm = <CODFormModal
    open={codOpen}
    onClose={() => setCodOpen(false)}
    product={product}
    quantity={effectiveQty}
    discountPct={qtyDiscountPct}
    landingSlug={landingSlug}
    landingVariant={landingVariantTag}
    onPhoneOrderCreated={handlePhoneOrderCreated}
    onDuplicateBlocked={(orderNumber, createdAt) => {
      const rec = { orderNumber, sku: product.sku || product.id, productName: product.title, phone: "", createdAt: new Date(createdAt).getTime() };
      saveLastOrder(rec);
      setRepeatBlocked(rec);
      setCodOpen(false);
    }}
    giftProducts={bundleGiftProducts}
    scratchGift={scratchEligible && scratchActive}
    oneTapPhone={oneTapPhone}
    orderDisplay={bundlePresentation ? { title: "საახალწლო ნაკრები — 2 ნივთი", image: bundlePresentation.heroImage || product.image } : undefined}
    summaryQuantityLabel={bundlePresentation ? "2 ნივთი ერთ ნაკრებში" : undefined}
  />;

  return (
    <div ref={pageRef} className="min-h-screen bg-background pb-4">
      {bundlePresentation ? <NewYearBundleLanding products={bundlePresentation.products} heroImage={bundlePresentation.heroImage} displayRemaining={bundleDisplayRemaining} onBuy={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} stickyHidden={inlineVisible || codOpen || addressOpen || doneOpen || upsellOpen || singleUpsellOpen} /> : woodPresentation && drEntry ? <WoodDiscLanding product={product} config={woodDiscConfig} selectedQty={selectedQty} onSelect={setSelectedQty} onBuy={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} preview={satoriPreviewMode(window.location.search)} modalOpen={codOpen || bumpOpen || addressOpen || doneOpen || singleUpsellOpen || upsellOpen} entry={drEntry} scratchEligible={scratchEligible} giftActive={scratchActive} onActivateGift={handleScratchActivate} scratchTester={scratchTester} scratchPhone={scratchPhone}/> : satoriPresentation ? <SatoriKnifeLanding product={product} config={satoriConfig} selectedQty={selectedQty} onSelect={setSelectedQty} onBuy={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} preview={satoriPreviewMode(window.location.search)} modalOpen={codOpen || bumpOpen || addressOpen || doneOpen || singleUpsellOpen || upsellOpen} entry={drEntry} /> : keratinPresentation ? <KeratinMaskLanding product={product} config={keratinConfig} selectedQty={selectedQty} onSelect={setSelectedQty} onBuy={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} preview={keratinPreviewMode(window.location.search)} entry={keraveEntry} /> : cameraPresentation ? <MiniCameraLanding product={product} config={cameraConfig} selectedQty={selectedQty} onSelect={setSelectedQty} onBuy={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} skin={usesVacuumPresentation(product.sku) ? 'vacuum' : undefined} gift={giftOffer && giftProduct ? <FreeGiftCard offer={giftOffer} giftProduct={giftProduct} /> : undefined} /> : <>
      {genericScratch && scratchActive && <div role="status" className="scratch-cta px-4 py-2 text-center text-sm font-bold">🎁 საჩუქარი გააქტიურებულია — +1 ცალი უფასოდ შენს შეკვეთაზე</div>}
      {genericPopup && <ScratchGiftPopup image={product.images?.[0] || product.image} initialPhone={scratchPhone} onActivate={async (p) => { await handleScratchActivate(p); setGenericPopup(false); }} onClose={() => setGenericPopup(false)} />}
      <StickyAnnouncementBar />
      <header className="sticky top-9 z-40 bg-card border-b border-border shadow-sm">
        <div className="container max-w-lg mx-auto px-4 py-3 flex items-center">
          <a href="/" className="p-1.5 -ml-1.5 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </a>
          <div className="mx-auto flex items-center gap-2"><img src={siteLogo || logoSrc} alt={siteName} className="h-7 w-auto" /><NewYearLogoAccent /></div>
          <div className="w-8" />
        </div>
      </header>

      <div
        className="container max-w-lg mx-auto px-4 space-y-5"
        style={{ paddingTop: "calc(28px + env(safe-area-inset-top))" }}
      >
        {/* 1+1 sticky offer banner (per-product) */}
        {onePlusOneEnabled && !repeatBlocked && (
          <div className="bg-background py-2">
            <OnePlusOneOffer
              slug={product.handle || landingSlug}
              unitPrice={product.price}
              timerMinutes={offerTimerMinutes}
              onOrder={handleCTA}
            />
          </div>
        )}

        {/* Product image slider */}

        <ProductImageSlider images={product.images?.length > 0 ? product.images : [product.image]} alt={product.title} />

        {/* Deal badges moved BELOW the image so they never cover text baked into product photos */}
        <LandingDealStrip discount={discount} badges={badges} />

        {/* Per-SKU benefit pills (below the image, never over it) */}
        <ProductBenefitBadges sku={product.sku} />


        <div ref={priceAnchor}>
          <h1 className="text-xl font-extrabold text-foreground leading-tight">{product.title}</h1>
          <div className="flex items-baseline gap-2.5 mt-2 flex-wrap">
            <span className="text-3xl font-extrabold text-primary">{totalPrice.toFixed(0)} ₾</span>
            {(oldPrice > product.price) && (
              <span className="text-base text-muted-foreground line-through">{(oldPrice * effectiveQty).toFixed(0)} ₾</span>
            )}
            {discount > 0 && (
              <span className="bg-deal text-deal-foreground text-xs font-extrabold px-2 py-0.5 rounded">-{discount}%</span>
            )}
            {!onePlusOneEnabled && selectedQty === 3 && getDefaultLandingQty(product.sku) === 3 && <OnePlusTwoBadge />}
            {onePlusOneEnabled && (
              <span className="text-xs font-bold text-destructive">2 ცალი ერთი ფასად</span>
            )}
          </div>
          {onePlusOneEnabled && <NewYearOfferTimer />}
          {genericScratch && scratchActive && (
            <p className="mt-2 inline-flex rounded-full bg-success px-3 py-1 text-sm font-black text-success-foreground">🎁 საჩუქარი დამატებულია: +1 ცალი უფასოდ</p>
          )}

        </div>

        {/* Cross-gifts are visible immediately after price, and repeated below. */}
        {(product.sku === "dana" || product.sku === "stikeri") && giftOffer && giftProduct && (
          <FreeGiftCard offer={giftOffer} giftProduct={giftProduct} />
        )}

        {/* Quantity selector (hidden while the 1+1 offer fixes qty at 2) */}
        {!onePlusOneEnabled && (
           <LandingQuantitySelector
             unitPrice={product.price}
             compareAtPrice={product.compareAtPrice}
             selectedQty={selectedQty}
             onSelect={setSelectedQty}
             sku={product.sku}
           />
        )}


        {<LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} label={onePlusOneEnabled ? "შეუკვეთე 2 ცალი ერთი ფასად" : "შეუკვეთე ახლა"} />}

        <LandingOrderTrust product={product} />

        {hasStockLimitedPrice && <StockLimitedPriceBadge />}

        {/* Pre-selected free gift */}
        {giftOffer && giftProduct && (
          <FreeGiftCard offer={giftOffer} giftProduct={giftProduct} />
        )}

        {/* SKU-002 urgency hook + delivery separator + promo creative */}
        {hasSku002QuantityOffer && <SkuUrgencyTimer />}

        {hasSku002QuantityOffer && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-success/25 bg-success/8 px-4 py-2.5">
            <Truck className="h-4 w-4 text-success" aria-hidden="true" />
            <span className="text-sm font-bold text-success">
              მიწოდება ყველა ქალაქში და სოფელში
            </span>
          </div>
        )}

        {/* Per-product promotional creative */}
        <ProductPromoImage sku={product.sku} />

        {/* Trust row */}


        {/* Animated "see it in action" demo (per-SKU) */}
        <ProductDemoGif sku={product.sku} />

        {/* Description as bullets */}
        {product.description && (
          <LandingBulletDescription
            description={product.description}
            preserveAuthoredFormatting={landingMedia?.preserveAuthoredDescription}
          />
        )}

        {/* Reviews */}
        <LandingReviews />
        <LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} label={onePlusOneEnabled ? "შეუკვეთე 2 ცალი ერთი ფასად" : "შეუკვეთე ახლა"} />
        <LandingPolicyFaq />
        <div className="pt-2"><LandingOrderButton onOrder={handleCTA} repeatBlocked={repeatBlocked} onReorder={handleReorder} label={onePlusOneEnabled ? "შეუკვეთე 2 ცალი ერთი ფასად" : "შეუკვეთე ახლა"} /></div>
      </div>

      {/* Sticky CTA */}
      <LandingStickyOrder hidden={inlineVisible} className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-sm border-t border-border p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="container max-w-lg mx-auto">
          {repeatBlocked ? (
            <RepeatOrderBlock orderNumber={repeatBlocked.orderNumber} onReorder={handleReorder} />
          ) : (
            <>
            {showGiftBlocks && (
              <p className="mb-1.5 flex items-center justify-center gap-1 text-sm font-extrabold text-success">
                <Gift className="h-4 w-4 shrink-0" /> {giftOffer.giftSku === "testwebo" ? "+ 19₾-იანი ლენტი საჩუქრად — უფასოდ" : giftOffer.limitedTime ? "შეზღუდული დროით + საშხაპე თავი უფასოდ" : "საჩუქარი შეკვეთაზე — უფასოდ"}
              </p>
            )}
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <p className="text-xl font-extrabold text-primary">{totalPrice.toFixed(0)} ₾</p>
                {effectiveQty > 1 && (
                  <p className="text-[10px] text-muted-foreground">{effectiveQty} ცალი</p>
                )}
              </div>
              <Button
                onClick={handleCTA}
                className="landing-order-button flex-1 min-h-14 rounded-xl bg-success px-2 text-sm font-bold leading-tight text-success-foreground shadow-lg hover:bg-success/90 animate-cta-pulse-success sm:text-base"
                size="lg"
              >
                <ShoppingCart className="h-5 w-5 mr-1.5 flex-shrink-0" />
                <span className="whitespace-normal">
                  {onePlusOneEnabled ? "შეუკვეთე 2 ცალი ერთი ფასად" : "შეუკვეთე ახლა"}
                </span>
              </Button>

            </div>
            </>
          )}
        </div>
      </LandingStickyOrder>

      </>}
      {/* Modals */}
      {checkoutForm}
      {hasSku002QuantityOffer && (
        <BumpOfferModal
          open={bumpOpen}
          orderId={pendingOrderId}
          product={product}
          bumpConfig={sku002BumpConfig}
          basePrice={pendingOrderTotal}
          deliveryFee={deliveryFee}
          onDone={handleBumpDone}
        />
      )}
      {singleOfferActive && singleOffer && singleOfferProduct && (
        <SingleUpsellSheet
          open={singleUpsellOpen}
          orderId={pendingOrderId}
          orderNumber={pendingOrderNumber}
          offer={singleOffer}
          offerProduct={singleOfferProduct}
          basePrice={pendingOrderTotal}
          deliveryFee={deliveryFee}
          onDone={handleSingleUpsellDone}
        />
      )}
      <LandingUpsellSheet

        open={upsellOpen}
        onClose={() => { setUpsellOpen(false); setDoneOpen(true); }}
        orderId={pendingOrderId}
        orderNumber={pendingOrderNumber}
        baseProduct={product}
        basePrice={pendingOrderTotal}
        baseDeliveryFee={STANDARD_SHIPPING_FEE}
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
        initialCity={pendingCity.name}
        initialCityId={pendingCity.id}
        quantity={effectiveQty}
        unitPrice={product.price}
        landingSlug={landingSlug}
        onComplete={handleAddressComplete}
        phone={oneTapPhone || undefined}
        onPhoneChange={setScratchPhone}
      />
    </div>
  );
};

export default ProductLanding;
