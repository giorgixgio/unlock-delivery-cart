import { getProductDemoMedia } from "@/lib/productDemoMedia";
import { Play } from "lucide-react";
import { useNearViewport } from "@/hooks/useNearViewport";

interface ProductDemoGifProps {
  sku: string | number | undefined | null;
  /** Bundle cards use the same clip as a silent, non-interactive loop. */
  passiveVideo?: boolean;
}

/**
 * Eye-catching "see it in action" animated demo card for product landing pages.
 * Only renders when a demo clip is registered for the product's SKU.
 */
const ProductDemoGif = ({ sku, passiveVideo = false }: ProductDemoGifProps) => {
  const media = getProductDemoMedia(sku);
  // Videos download only when scrolled near, so they never compete with the hero.
  const { ref: nearRef, near } = useNearViewport<HTMLDivElement>("300px");
  if (!media) return null;
  const passive = media.passiveVideo || passiveVideo;

  return (
    <>
    <section className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 via-card to-primary/5 shadow-lg">
      {/* Glow accent */}
      <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-success/20 blur-3xl" />

      <div className="relative flex flex-col items-center gap-3 p-4">
        <div className="flex items-center gap-1.5 self-start">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
            <Play className="h-3 w-3 fill-primary" />
            {media.eyebrow ?? "როგორ მუშაობს"}
          </span>
        </div>

        <div ref={nearRef} className="relative aspect-square w-full max-w-[280px] overflow-hidden rounded-xl bg-muted shadow-md ring-1 ring-border">
          {media.type === "video" ? (!near ? <div className="h-full w-full" aria-hidden /> : (
            <video
              src={media.src}
              aria-label={media.caption}
              className={passive ? "pointer-events-none block h-full w-full object-contain" : "h-full w-full object-contain"}
              autoPlay
              muted
              loop
              playsInline
              controls={!passive}
              disablePictureInPicture={passive}
              disableRemotePlayback={passive}
              preload={passive ? "auto" : "metadata"}
              onLoadedData={passive ? (event) => {
                const video = event.currentTarget;
                video.muted = true;
                void video.play().catch(() => {});
              } : undefined}
            />
          )) : (
            <img
              src={media.src}
              alt={media.caption}
              className="h-full w-full object-contain"
              loading="lazy"
            />
          )}
        </div>

        <p className="text-center text-sm font-semibold leading-snug text-foreground">
          {media.caption}
        </p>
      </div>
    </section>
    {media.supportingImage && (
      <img
        src={media.supportingImage.src}
        alt={media.supportingImage.alt}
        className="block h-auto w-full rounded-lg"
        width={1243}
        height={768}
        loading="lazy"
        decoding="async"
      />
    )}
    </>
  );
};

export default ProductDemoGif;
