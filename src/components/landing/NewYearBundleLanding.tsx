import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Gift, PackageCheck, Phone, ShoppingCart, Truck } from "lucide-react";
import logoSrc from "@/assets/logo.png";
import { useSiteBranding } from "@/hooks/useSiteBranding";
import { useProductReviews } from "@/hooks/useCameraReviews";
import type { LastOrderRecord } from "@/lib/lastOrderStore";
import { LANDING_POLICY_REASSURANCE } from "@/lib/storePolicies";
import { NEW_YEAR_BUNDLE_PRICE, newYearBundleCatalogTotal } from "@/lib/newYearBundle";
import type { Product } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import ProductImageSlider from "./ProductImageSlider";
import ProductDemoGif from "./ProductDemoGif";
import StockLimitedPriceBadge from "./StockLimitedPriceBadge";
import LandingOrderButton from "./LandingOrderButton";
import LandingOrderTrust from "./LandingOrderTrust";
import LandingPolicyFaq from "./LandingPolicyFaq";
import LandingStickyOrder from "./LandingStickyOrder";
import StickyAnnouncementBar from "./StickyAnnouncementBar";
import CameraReviewList from "./CameraReviewList";
import { NewYearLogoAccent } from "./NewYearOffer";

const CARD_CONTENT = {
  "G888-T4656-0012_4": {
    name: "ხის დამუშავების დისკი",
    bullets: ["ძველ ხეს, მაგიდას, ღობეს ახალივით აქცევს", "ეწვის ნებისმიერ კუთხსახეხზე (ბოლგარკაზე)", "ხეხვა, გაპრიალება, ფორმის მიცემა"],
    forWhom: "ვისთვის: მამას / ხელოსანს",
  },
  dana: {
    name: "SATORI დანა-საფრცქვნელი",
    bullets: ["ბოსტნეული, ხილი, ხორცი — წამებში", "უჟანგავი ფოლადი, ხის სახელური", "ბოთლის გასახსნელიც აქვს"],
    forWhom: "ვისთვის: სამზარეულოსთვის",
  },
  stikeri: {
    name: "სიგნალის სტიკერი",
    bullets: ["ეკვრება ტელეფონის უკანა მხარეს წამებში", "თხელია და ქეისის ქვეშაც ეტევა"],
    forWhom: "ვისთვის: ტელეფონისთვის",
  },
} as const;

export default function NewYearBundleLanding({
  products,
  heroImage,
  remaining,
  onBuy,
  repeatBlocked,
  onReorder,
  orderForm,
  stickyHidden,
}: {
  products: Product[];
  heroImage?: string;
  remaining: number | null;
  onBuy: () => void;
  repeatBlocked: LastOrderRecord | null;
  onReorder: () => void;
  orderForm: ReactNode;
  stickyHidden: boolean;
}) {
  const { logoUrl: siteLogo, siteName } = useSiteBranding();
  const bySku = useMemo(() => new Map(products.map((product) => [product.sku, product])), [products]);
  const disc = bySku.get("G888-T4656-0012_4")!;
  const dana = bySku.get("dana")!;
  const sticker = bySku.get("stikeri")!;
  const orderedCards = [disc, dana, sticker];
  const catalogTotal = newYearBundleCatalogTotal(products);
  const gallery = [heroImage?.trim(), ...products.map((product) => product.image)].filter((image): image is string => !!image);
  const soldOut = remaining === 0;

  const discReviews = useProductReviews(disc.id, disc.sku, false);
  const danaReviews = useProductReviews(dana.id, dana.sku, false);
  const stickerReviews = useProductReviews(sticker.id, sticker.sku, false);
  const reviews = useMemo(() => {
    const unique = new Map<string, (typeof discReviews.data extends infer T ? T extends (infer R)[] ? R : never : never)>();
    for (const review of [...(discReviews.data ?? []), ...(danaReviews.data ?? []), ...(stickerReviews.data ?? [])]) unique.set(review.id, review);
    return [...unique.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [discReviews.data, danaReviews.data, stickerReviews.data]);

  const productLinks = <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
    {orderedCards.map((product) => <Link key={product.id} to={`/p/${product.handle}`} className="font-bold text-primary underline underline-offset-4">{CARD_CONTENT[product.sku as keyof typeof CARD_CONTENT].name}</Link>)}
  </div>;

  return <div className="min-h-screen bg-background pb-28">
    <StickyAnnouncementBar />
    <header className="sticky top-9 z-40 border-b border-border bg-card shadow-sm">
      <div className="container mx-auto flex max-w-lg items-center px-4 py-3">
        <Link to="/" aria-label="მთავარი გვერდი" className="-ml-1.5 rounded-lg p-1.5 transition-colors hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="mx-auto flex items-center gap-2"><img src={siteLogo || logoSrc} alt={siteName} className="h-7 w-auto" /><NewYearLogoAccent /></div>
        <div className="w-8" />
      </div>
    </header>

    <main className="container mx-auto max-w-lg space-y-7 px-4 pt-7">
      <ProductImageSlider images={gallery} alt="საახალწლო სამი ნივთის ნაკრები" />

      <section aria-labelledby="new-year-bundle-title" className="space-y-4">
        <div>
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-extrabold text-primary"><Gift className="h-4 w-4" /> საახალწლო შეთავაზება</p>
          <h1 id="new-year-bundle-title" className="text-2xl font-extrabold leading-tight text-foreground">საახალწლო ნაკრები — 3 ნივთი, 1 ფასი</h1>
          <div className="mt-3 flex items-baseline gap-3">
            <strong className="text-4xl font-black text-primary">{NEW_YEAR_BUNDLE_PRICE}₾</strong>
            <span className="text-xl text-muted-foreground line-through">{catalogTotal}₾</span>
          </div>
        </div>
        <StockLimitedPriceBadge remaining={remaining} />
        <LandingOrderButton onOrder={onBuy} repeatBlocked={repeatBlocked} onReorder={onReorder} disabled={soldOut} label={soldOut ? "ნაკრები ამოიწურა" : "შეუკვეთე — გადახდა კურიერთან"} />
        <LandingOrderTrust product={dana} showPhotoReviews={false} />
      </section>

      <section aria-labelledby="new-year-box" className="space-y-4">
        <h2 id="new-year-box" className="text-2xl font-extrabold">რა არის ყუთში 🎁</h2>
        {orderedCards.map((product, index) => {
          const content = CARD_CONTENT[product.sku as keyof typeof CARD_CONTENT];
          return <article key={product.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-base font-black text-primary-foreground">{index + 1}</span>
              <h3 className="text-lg font-extrabold leading-tight">{content.name}</h3>
            </div>
            <div className="p-3"><ProductDemoGif sku={product.sku} passiveVideo /></div>
            <ul className="space-y-2 px-4 pb-3">
              {content.bullets.map((bullet) => <li key={bullet} className="flex items-start gap-2 text-base leading-snug"><Check className="mt-0.5 h-5 w-5 shrink-0 text-success" />{bullet}</li>)}
            </ul>
            <p className="bg-primary/5 px-4 py-3 text-base font-bold text-primary">{content.forWhom}</p>
          </article>;
        })}
      </section>

      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-center">
        <h2 className="text-xl font-extrabold">ვის აჩუქო?</h2>
        <p className="mt-2 text-lg font-bold leading-relaxed">მამას · მეუღლეს · ძმას · საკუთარ თავს</p>
      </section>

      <section aria-labelledby="new-year-steps" className="space-y-3">
        <h2 id="new-year-steps" className="text-2xl font-extrabold">როგორ ვუკვეთავ</h2>
        {[
          { icon: PackageCheck, text: "შეავსე ფორმა" },
          { icon: Phone, text: "ოპერატორი დაგირეკავს დასადასტურებლად" },
          { icon: Truck, text: "კურიერი მოგიტანს, გადაიხდი ადგილზე" },
        ].map((step, index) => <div key={step.text} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><step.icon className="h-5 w-5" /></span>
          <p className="text-base font-bold"><span className="mr-2 text-primary">{index + 1}.</span>{step.text}</p>
        </div>)}
      </section>

      {orderForm}

      {reviews.length > 0 && <section aria-labelledby="new-year-reviews" className="space-y-4">
        <h2 id="new-year-reviews" className="text-2xl font-extrabold">მომხმარებლების შეფასებები</h2>
        <CameraReviewList reviews={reviews} />
      </section>}

      <LandingPolicyFaq additionalItems={[
        { question: "შემიძლია ცალ-ცალკე ვიყიდო?", answer: <>დიახ, თითოეული ნივთი შეგიძლიათ შეიძინოთ ცალკე, მის ჩვეულებრივ ფასად:{productLinks}</> },
        { question: "რას აკეთებს სიგნალის სტიკერი?", answer: "სტიკერი ეკვრება ტელეფონის უკანა მხარეს. შედეგი დამოკიდებულია ადგილმდებარეობასა და ოპერატორის დაფარვაზე — დეტალებს ოპერატორი ზარის დროს აგიხსნით." },
        { question: "როგორ მოქმედებს უარი და დაბრუნება?", answer: LANDING_POLICY_REASSURANCE.refusalAnswer },
      ]} />
    </main>

    <LandingStickyOrder hidden={stickyHidden} className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 p-3 shadow-lg backdrop-blur-sm">
      <div className="container mx-auto max-w-lg">
        <Button type="button" onClick={onBuy} disabled={soldOut} className="h-14 w-full gap-2 rounded-xl bg-success text-base font-extrabold text-success-foreground hover:bg-success/90">
          <ShoppingCart className="h-5 w-5" />{soldOut ? "ნაკრები ამოიწურა" : `${NEW_YEAR_BUNDLE_PRICE}₾ · შეუკვეთე`}
        </Button>
      </div>
    </LandingStickyOrder>
  </div>;
}
