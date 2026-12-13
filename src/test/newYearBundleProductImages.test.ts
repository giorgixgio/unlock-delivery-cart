import { describe, expect, it } from "vitest";
import { getNewYearBundleProductImageSources } from "@/lib/newYearBundleProductImages";

const originals = [
  ["dana", "https://cdn.example/storage/v1/object/public/product-images/dana/1796068380839_lhg950.png"],
  ["wood-disc", "https://cdn.example/storage/v1/object/public/product-images/G888-T4656-0012_4/1789494824965_xnst2j.png"],
  ["stikeri", "https://cdn.example/storage/v1/object/public/product-images/stikeri/1794867845354_6rr1r7.png"],
] as const;

describe("New Year bundle product image sources", () => {
  it.each(originals)("uses cached responsive WebP variants for %s", (name, original) => {
    const sources = getNewYearBundleProductImageSources(original);
    expect(sources?.src).toContain(`new-year-bundle-${name}_400x.webp`);
    expect(sources?.srcSet).toContain(`new-year-bundle-${name}_400x.webp 400w`);
    expect(sources?.srcSet).toContain(`new-year-bundle-${name}_800x.webp 800w`);
    expect(sources?.placeholderSrc).toContain(`new-year-bundle-${name}_32x.webp`);
  });

  it("leaves changed or third-party product images on their original URL", () => {
    expect(getNewYearBundleProductImageSources("https://cdn.example/storage/v1/object/public/product-images/dana/replacement.png")).toBeNull();
    expect(getNewYearBundleProductImageSources("https://images.example/dana.png")).toBeNull();
    expect(getNewYearBundleProductImageSources()).toBeNull();
  });
});
