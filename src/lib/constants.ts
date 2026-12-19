export const MIN_PRODUCT_QUANTITY = 3;
export const DELIVERY_THRESHOLD = MIN_PRODUCT_QUANTITY; // alias kept for compat
export const DELIVERY_FEE = 0;

export const CATEGORIES = [
  { id: "all", label: "ყველა" },
  { id: "სამზარეულო", label: "სამზარეულო" },
  { id: "სახლი-ინტერიერი", label: "სახლი & ინტერიერი" },
  { id: "თავის-მოვლა-სილამაზე", label: "სილამაზე" },
  { id: "ხელსაწყოები", label: "ხელსაწყოები" },
  { id: "ავტომობილი", label: "ავტომობილი" },
  { id: "ბავშვები", label: "ბავშვები" },
  { id: "სპორტი-აქტიური-ცხოვრება", label: "სპორტი" },
  { id: "აბაზანა-სანტექნიკა", label: "აბაზანა" },
  { id: "განათება", label: "განათება" },
  { id: "ბაღი-ეზო", label: "ბაღი & ეზო" },
  { id: "ელექტრონიკა-გაჯეტები", label: "ელექტრონიკა" },
  { id: "აქსესუარები", label: "აქსესუარები" },
  { id: "ცხოველები", label: "შინაური ცხოველები" },
  { id: "კემპინგი-ტურიზმი", label: "კემპინგი & ტურიზმი" },
  { id: "უსაფრთხოება-სპეცტანსაცმელი", label: "უსაფრთხოება & სპეცტანსაცმელი" },
  { id: "ჩანთები-ორგანაიზერები", label: "ჩანთები & ორგანაიზერები" },
  { id: "თამბაქოს-აქსესუარები", label: "თამბაქოს აქსესუარები" },
  { id: "uncategorized", label: "სხვა" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export interface Product {
  id: string;
  title: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  images: string[];
  category: string;
  categories: string[];
  tags: string[];
  sku: string;
  available: boolean;
  isVerified: boolean;
  isPriorityImpulse: boolean;
  description: string;
  vendor: string;
  handle: string;
  warehouse: string;
  binLocation?: string;
  /** Set by an active landing price test; saved as an order tag. */
  priceTestTag?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  /** Free promo unit stored as its own 0 ₾ order line (order_items.is_gift). */
  isGift?: boolean;
}
