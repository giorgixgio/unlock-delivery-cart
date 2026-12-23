import tapeGiftAsset from "@/assets/testwebo_800x.webp.asset.json";
import type { CartItem, Product } from '@/lib/constants';

/**
 * Pre-selected free gift attached to every order of a given base SKU
 * (landing funnel only). The gift is added to the order as a real
 * order item priced at 0 ₾ — so warehouse pickers and courier labels
 * see BOTH SKUs and nothing gets forgotten.
 */
export interface FreeGiftOffer {
  /** SKU of the product given away for free */
  giftSku: string;
  /** Value shown as struck-through (GEL). Falls back to the product price. */
  valueGel?: number;
  /** Short marketing name shown on the landing page */
  label: string;
  headline: string;
  bullets: string[];
  /** Highlight limited-time gifts without inventing an expiry date. */
  limitedTime?: boolean;
  /** Canonical uploaded gift image shared by the landing and checkout. */
  image?: string;
}

export const FREE_GIFT_OFFERS: Record<string, FreeGiftOffer> = {
  dana: {
    giftSku: "stikeri",
    valueGel: 24,
    label: "საჩუქარი",
    headline: "24₾-იანი სტიკერი — შენთვის უფასოდ!",
    bullets: [
      "მობილური სიგნალის გამაძლიერებელი სტიკერი — DANA-ს შეკვეთასთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  stikeri: {
    giftSku: "dana",
    valueGel: 29,
    label: "საჩუქარი",
    headline: "29₾-იანი DANA — შენთვის უფასოდ!",
    bullets: [
      "მრავალფუნქციური სამზარეულოს ხელსაწყო — სტიკერის შეკვეთასთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  "002": {
    giftSku: "stikeri",
    valueGel: 24,
    label: "საჩუქარი",
    headline: "24₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "ტელეფონის სიგნალის გამაძლიერებელი სტიკერი — კამერასთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  testtaro: {
    giftSku: "testwebo",
    image: tapeGiftAsset.url,
    valueGel: 19,
    label: "საჩუქარი",
    headline: "19₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "ორმხრივი წებოვანი ლენტი — თაროსთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  "136": {
    giftSku: "testfiber",
    image: "https://apkephplnoefbuxoyovr.supabase.co/storage/v1/object/public/product-images/testfiber/1794761329378_as1wvz.png",
    valueGel: 19,
    label: "საჩუქარი",
    headline: "19₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "მიკროფიბრის საწმენდი ტილო FiberX — გამაძლიერებელთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  "G888-T4656-0010": {
    giftSku: "testfiber",
    image: "https://apkephplnoefbuxoyovr.supabase.co/storage/v1/object/public/product-images/testfiber/1794761329378_as1wvz.png",
    valueGel: 19,
    label: "საჩუქარი",
    headline: "19₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "მიკროფიბრის საწმენდი ტილო FiberX — მტვერსასრუტთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  testumbrella: {
    giftSku: "47",
    image: "https://apkephplnoefbuxoyovr.supabase.co/storage/v1/object/public/product-images/10068775895335/1788141882390_8xqnno.avif",
    valueGel: 24,
    label: "საჩუქარი",
    headline: "24₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "მრავალჯერადი საწვიმარი — ქოლგასთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  testpets: {
    giftSku: "testpetgift",
    valueGel: 19,
    label: "საჩუქარი",
    headline: "19₾-იანი საჩუქარი — შენთვის უფასოდ!",
    bullets: [
      "ინტერაქტიული ცხოველის ბურთი ბუმბულით — საწმენდთან ერთად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  "G888-T4656-0017": {
    giftSku: "17GIFT",
    image: "https://apkephplnoefbuxoyovr.supabase.co/storage/v1/object/public/product-images/17GIFT%2Fring_shower_head.jpg",
    valueGel: 0,
    limitedTime: true,
    label: "საჩუქარი",
    headline: "შეზღუდული დროით — საჩუქარი უფასოდ!",
    bullets: [
      "შეუკვეთე და მიიღე მეორე საშხაპე თავი საჩუქრად",
      "იმავე ამანათში — დამატებითი გადასახადის გარეშე",
    ],
  },
  // შინაური ცხოველების თმის კოლექტორი → ჩანთა გასარეცხი ტანსაცმლისთვის
  "316": {
    giftSku: "147",
    valueGel: 24,
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  // ბატარეაზე მომუშავე ნათურა → 3-დონიანი დანების გასამწფო
  "450": {
    giftSku: "242",
    valueGel: 19,
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  "411": {
    giftSku: "294",
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  "123": {
    giftSku: "57",
    valueGel: 9,
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  "24": {
    giftSku: "423",
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  "4": {
    giftSku: "307",
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
  "454": {
    giftSku: "8",
    label: "საჩუქარი",
    headline: "საჩუქარი ყველა შეკვეთაზე",
    bullets: [
      "იგზავნება იმავე ამანათში — დამატებითი გადასახადის გარეშე",
      "უკვე დამატებულია შენს შეკვეთაში",
    ],
  },
};

/** Base SKU → gift SKU pairs. Orders holding exactly one such pair are still
 *  treated as a SINGLE-SKU order for courier picking (one bin trip, gift is
 *  grabbed alongside), while the printed label lists both SKUs. */
export const FREE_GIFT_PAIRS: [string, string][] = Object.entries(FREE_GIFT_OFFERS).map(
  ([base, o]) => [base, o.giftSku]
);

/** Non-gift SKU pairs that also stay in the SINGLE lane for courier picking
 *  (paid upsell that ships in the same parcel). Keep in sync with the
 *  GIFT_PAIRS list in supabase/functions/export-courier/index.ts. */
export const SINGLE_LANE_PAIRS: [string, string][] = [
  ...FREE_GIFT_PAIRS,
  // SKU 002 (camera) + its 0011 GPS-tracker upsell — picked together.
  ["002", "0011"],
];

/** True when the order's SKU set is exactly one single-lane pair
 *  (base+gift, or an allowed base+upsell combo). */
export function isGiftPairSkuSet(skus: string[]): boolean {
  const set = new Set(skus.map(String).filter(Boolean));
  if (set.size !== 2) return false;
  return SINGLE_LANE_PAIRS.some(([b, g]) => set.has(b) && set.has(g));
}

export function getFreeGiftOffer(sku?: string | null): FreeGiftOffer | null {
  if (!sku) return null;
  return FREE_GIFT_OFFERS[String(sku)] ?? null;
}

/** Participation in a scratch reveal never controls an automatic gift. */
export function buildFreeGiftItems(giftProduct?: Product | null | Array<Product | null | undefined>): CartItem[] {
  const gifts = Array.isArray(giftProduct) ? giftProduct : [giftProduct];
  return gifts.filter((gift): gift is Product => !!gift).map((gift) => ({
    product: { ...gift, price: 0 },
    quantity: 1,
    isGift: true,
  }));
}

