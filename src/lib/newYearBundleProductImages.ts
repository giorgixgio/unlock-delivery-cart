import dana32 from "@/assets/new-year-bundle-dana_32x.webp.asset.json";
import dana400 from "@/assets/new-year-bundle-dana_400x.webp.asset.json";
import dana800 from "@/assets/new-year-bundle-dana_800x.webp.asset.json";
import woodDisc32 from "@/assets/new-year-bundle-wood-disc_32x.webp.asset.json";
import woodDisc400 from "@/assets/new-year-bundle-wood-disc_400x.webp.asset.json";
import woodDisc800 from "@/assets/new-year-bundle-wood-disc_800x.webp.asset.json";
import stikeri32 from "@/assets/new-year-bundle-stikeri_32x.webp.asset.json";
import stikeri400 from "@/assets/new-year-bundle-stikeri_400x.webp.asset.json";
import stikeri800 from "@/assets/new-year-bundle-stikeri_800x.webp.asset.json";
import { NEW_YEAR_BUNDLE_HERO_SIZES, type NewYearBundleHeroSources } from "@/lib/newYearBundleHero";

const PRODUCT_IMAGE_VARIANTS: Record<string, NewYearBundleHeroSources> = {
  "/storage/v1/object/public/product-images/dana/1796068380839_lhg950.png": {
    src: dana400.url,
    srcSet: `${dana400.url} 400w, ${dana800.url} 800w`,
    sizes: NEW_YEAR_BUNDLE_HERO_SIZES,
    placeholderSrc: dana32.url,
  },
  "/storage/v1/object/public/product-images/G888-T4656-0012_4/1789494824965_xnst2j.png": {
    src: woodDisc400.url,
    srcSet: `${woodDisc400.url} 400w, ${woodDisc800.url} 800w`,
    sizes: NEW_YEAR_BUNDLE_HERO_SIZES,
    placeholderSrc: woodDisc32.url,
  },
  "/storage/v1/object/public/product-images/stikeri/1794867845354_6rr1r7.png": {
    src: stikeri400.url,
    srcSet: `${stikeri400.url} 400w, ${stikeri800.url} 800w`,
    sizes: NEW_YEAR_BUNDLE_HERO_SIZES,
    placeholderSrc: stikeri32.url,
  },
};

/** Uses permanent CDN copies only for the three known bundle gallery originals. */
export function getNewYearBundleProductImageSources(image?: string): NewYearBundleHeroSources | null {
  if (!image) return null;
  try {
    return PRODUCT_IMAGE_VARIANTS[new URL(image, "https://bundle.local").pathname] ?? null;
  } catch {
    return null;
  }
}
