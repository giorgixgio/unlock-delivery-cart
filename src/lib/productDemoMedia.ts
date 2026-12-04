/**
 * Per-SKU animated demo media (short loop clips / GIFs / animated WebP) shown on
 * product landing pages. Add an entry here to surface a "see it in action" card
 * on that product's landing page. Keep entries sparse and high-quality — these
 * are conversion assets, not gallery images.
 */

export interface ProductDemoMedia {
  /** Animated demo image or video URL. */
  src: string;
  /** Use the native video player for video clips. */
  type?: "video";
  /** Silent, non-interactive autoplay loop without player controls. */
  passiveVideo?: boolean;
  /** Short Georgian caption shown under the clip. */
  caption: string;
  /** Optional small eyebrow label above the caption. */
  eyebrow?: string;
  /** Supporting image placed below the demo. */
  supportingImage?: { src: string; alt: string };
}

import sku0019Demo from "@/assets/sku0019-demo.webp.asset.json";
import sku0017Demo from "@/assets/sku0017-demo.webp.asset.json";
import sku0012Demo from "@/assets/sku0012-2-demo.webm.asset.json";
import sku0012BottleDemo from "@/assets/sku0012-bottle-cutter-demo.webp.asset.json";
import sku0009GrabBarDemo from "@/assets/sku0009-grab-bar-demo.webp.asset.json";
import woodDiscGrinder from "@/assets/wood-disc-grinder.mp4.asset.json";
import sku0008FabricShaverDemo from "@/assets/sku0008-fabric-shaver-demo.webp.asset.json";
import danaPeelerDemo from "@/assets/dana-peeler-demo.mp4.asset.json";
import danaPeelerComparison from "@/assets/dana-peeler-comparison-small.webp.asset.json";
import stikeriDemo from "@/assets/stikeri-demo-web.mp4.asset.json";

const NOZZLE_DEMO: ProductDemoMedia = {
  src: sku0019Demo.url,
  eyebrow: "როგორ მუშაობს",
  caption: "მაღალი წნევის ჭავლი — ერთი გადასმით ჩამორეცხავს ჭუჭყს ბეტონიდან და ეზოდან",
};

const SHOWERHEAD_DEMO: ProductDemoMedia = {
  src: sku0017Demo.url,
  eyebrow: "როგორ მუშაობს",
  caption: "ძლიერი წნევა და ერთგვაროვანი ჭავლი — ჩვეულებრივ შხაპთან შედარებით 3× უკეთესი მოცულობა",
};

const DEMO_MEDIA: Record<string, ProductDemoMedia> = {
  stikeri: {
    src: stikeriDemo.url,
    type: "video",
    passiveVideo: true,
    eyebrow: "როგორ მუშაობს",
    caption: "ნახეთ მობილურის სტიკერის გამოყენება ვიდეოში",
  },
  // Pet-hair laundry collector — demo of placing it in the washing machine
  "316": {
    src: "/images/sku316-demo.webp",
    eyebrow: "როგორ მუშაობს",
    caption: "უბრალოდ ჩაუდეთ სარეცხ მანქანაში — თმა და ბუსუსი თავად შემოიყრება",
  },
  // High-pressure washing nozzle (TrendMart)
  "g888-t4656-0019": NOZZLE_DEMO,
  // Glass bottle cutter (TrendMart)
  "g888-t4656-0012": {
    src: sku0012BottleDemo.url,
    eyebrow: "როგორ მუშაობს",
    caption: "მიამაგრეთ ბოთლი, მოატრიალეთ და მიიღეთ თანაბარი ზღვარი — ნახეთ პროცესი ვიდეოში",
  },
  // High-pressure showerhead (TrendMart)
  "g888-t4656-0017": SHOWERHEAD_DEMO,
  // Suction grab bar for shower/bathtub (TrendMart)
  "g888-t4656-0009": {
    src: sku0009GrabBarDemo.url,
    eyebrow: "როგორ მუშაობს",
    caption: "მიამაგრეთ კედელზე ერთი მოძრაობით — საიმედო საყრდენი ხელისთვის შხაპის ან აბაზანის მიღებისას",
  },
  // Portable fabric shaver (TrendMart)
  "g888-t4656-0008": {
    src: sku0008FabricShaverDemo.url,
    eyebrow: "როგორ მუშაობს",
    caption: "ნახეთ, როგორ აშორებს ბუსუსებს ტანსაცმელს",
  },
  // Wood carving disc — same grinder clip as the dedicated landing
  "g888-t4656-0012_4": {
    src: woodDiscGrinder.url,
    type: "video",
    eyebrow: "ნახე მოქმედებაში",
    caption: "ხის ზედაპირის დამუშავება კუთხსახეხზე დამაგრებული დისკით",
  },
  "g888-t4656-0012_2": {
    src: sku0012Demo.url,
    type: "video",
    eyebrow: "როგორ მუშაობს",
    caption: "ნახეთ პროდუქტის გამოყენება ვიდეოში",
  },
  // SATORI heavy-duty kitchen peeler
  dana: {
    src: danaPeelerDemo.url,
    type: "video",
    eyebrow: "როგორ მუშაობს",
    caption: "მყარი კანისა და ბოსტნეულის სწრაფი გათლა ერთი მოძრაობით",
    supportingImage: {
      src: danaPeelerComparison.url,
      alt: "SATORI მრავალფუნქციური სათლელი — შედარება ჩვეულებრივ სათლელთან",
    },
  },
};

export function getProductDemoMedia(sku: string | number | undefined | null): ProductDemoMedia | null {
  if (!sku) return null;
  return DEMO_MEDIA[String(sku).trim().toLowerCase()] ?? null;
}
