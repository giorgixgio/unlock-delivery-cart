import hero32 from "@/assets/new-year-bundle-hero_32x.webp.asset.json";
import hero400 from "@/assets/new-year-bundle-hero_400x.webp.asset.json";
import hero800 from "@/assets/new-year-bundle-hero_800x.webp.asset.json";

const LEGACY_HERO_PATH = "/storage/v1/object/public/product-images/3-nivti-29/1797117445969_5c3glf.webp";
const UPLOADED_HERO_MARKER = "/storage/v1/object/public/product-images/landing/3-nivti-29/hero-";
export const NEW_YEAR_BUNDLE_HERO_SIZES = "(max-width: 639px) calc(100vw - 32px), 448px";

export interface NewYearBundleHeroSources {
  src: string;
  srcSet: string;
  sizes: string;
  placeholderSrc?: string;
}

/**
 * The original campaign hero has permanent CDN variants. New editor uploads use
 * the same _400x/_800x convention; unrelated admin URLs keep their original src.
 */
export function getNewYearBundleHeroSources(heroImage?: string): NewYearBundleHeroSources | null {
  if (!heroImage) return null;
  let pathname: string;
  try {
    pathname = new URL(heroImage, "https://bundle.local").pathname;
  } catch {
    return null;
  }

  if (pathname === LEGACY_HERO_PATH) {
    return {
      src: hero400.url,
      srcSet: `${hero400.url} 400w, ${hero800.url} 800w`,
      sizes: NEW_YEAR_BUNDLE_HERO_SIZES,
      placeholderSrc: hero32.url,
    };
  }

  if (pathname.includes(UPLOADED_HERO_MARKER) && /\.webp$/i.test(pathname)) {
    const mobile = heroImage.replace(/\.webp(?=$|\?)/i, "_400x.webp");
    const desktop = heroImage.replace(/\.webp(?=$|\?)/i, "_800x.webp");
    return {
      src: mobile,
      srcSet: `${mobile} 400w, ${desktop} 800w`,
      sizes: NEW_YEAR_BUNDLE_HERO_SIZES,
    };
  }

  return null;
}
