import { describe, expect, it } from "vitest";
import { getNewYearBundleHeroSources, NEW_YEAR_BUNDLE_HERO_SIZES } from "@/lib/newYearBundleHero";

describe("New Year bundle hero sources", () => {
  it("uses cached mobile and desktop variants for the original campaign image", () => {
    const sources = getNewYearBundleHeroSources("https://cdn.example/storage/v1/object/public/product-images/3-nivti-29/1797117445969_5c3glf.webp");
    expect(sources?.src).toContain("new-year-bundle-hero_400x.webp");
    expect(sources?.srcSet).toContain("400w");
    expect(sources?.srcSet).toContain("800w");
    expect(sources?.placeholderSrc).toContain("new-year-bundle-hero_32x.webp");
    expect(sources?.sizes).toBe(NEW_YEAR_BUNDLE_HERO_SIZES);
  });

  it("uses the variants produced by the admin hero uploader", () => {
    const original = "https://cdn.example/storage/v1/object/public/product-images/landing/3-nivti-29/hero-123.webp";
    const sources = getNewYearBundleHeroSources(original);
    expect(sources?.src).toBe(original.replace(".webp", "_400x.webp"));
    expect(sources?.srcSet).toContain(original.replace(".webp", "_800x.webp"));
  });

  it("leaves manually pasted third-party hero images untouched", () => {
    expect(getNewYearBundleHeroSources("https://images.example/hero.webp")).toBeNull();
    expect(getNewYearBundleHeroSources()).toBeNull();
  });
});
