# src/lib rules

- Interrupted Onway sends retain their batch ID, original selection/tags and cumulative results in the shared sender; continuation uses `chunkBody` with those totals, so short requests never become separate label batches.

- Automatic gifts use `freeGiftOffers` and `buildFreeGiftItems` in shared checkout; scratch reveals never gate gift eligibility, so skipping them cannot remove the zero-price warehouse gift line.

- Orders tab counts and review categories use one `admin_order_counts` snapshot with existing Orders access and server-side store resolution; wait for saved preferences/modifiers, preserve presentation ID scope and reconcile rounding, so preliminary or truncated counts never flash on reload.

- Manual product photo reviews use non-null `product_reviews.review_channel`, a safe product-id feed and private `product-review-photos` signed URLs; `productPhotoReviews` validates/compresses uploads and the shared landing trust row renders a separate strip, preserving legacy fixed reviews and checkout. Admin product-row management is lazy-loaded and ordering uses an atomic RPC.

- Replacements (free resend for a delivered order, no pickup/restock) are created only via the `create_replacement_order` RPC, rules mirrored in pure `src/lib/replacementRules.ts`: the replacement is an `is_return` order tagged `replacement` linked by `original_order_id`, and the lead closes as `merged` with `merged_into_order_id` + tag `converted_to_replacement`, because merged leads are already excluded from queue, stock and cancel stats.
- Per-SKU landing benefit pills live in `src/lib/productBenefitBadges.ts` and render through the shared `ProductBenefitBadges` component below the product image, so badge copy, contrast and placement stay consistent across /p pages.
- Direct-response landings in the camera layout family are registered in `DR_LANDINGS` (`src/lib/drLandings.ts`); the camera entry mirrors its existing constants and its page is untouched, while product-id entries (e.g. SATORI) render their own themed page (SATORI computes its package rows via `satoriTiers` from product price/compare and shared tiers, with a presentation-only evergreen timer) through GenericLanding's shared checkout, bump and analytics.

- Wood-disc is an isolated DR_LANDINGS product-id presentation through GenericLanding; public sample reviews remain explicitly illustrative and excluded from real ratings, and its evergreen timer repeats through the pure woodDiscTimer helper without writing prices, so existing checkout ownership and truthful proof stay intact.
- Wood-disc uses its uploaded grinder clip and poster as presentation fallback when editor media slots are empty; configured media takes precedence, preserving editability without altering checkout or other landings.

- Same-SKU promo units (wood-disc scratch card) are separate `order_items` rows with `is_gift=true` and 0 ₾ plus `orders.promo`, rules in pure `src/lib/scratchGift.ts`; label/description/weight text comes from `_shared/courierLabel.ts` and merges must never stack or reprice gift rows, because stock and packing sum all rows while revenue must exclude the gift.
- Scratch-card phone captures live in `scratch_leads` (never orders): anon writes only through the deduping `scratch_lead_submit` RPC, an orders AFTER INSERT trigger links leads by phone, and pure mirrors live in `src/lib/scratchLeads.ts`; the owner tester device (`scratch_tester`) suppresses all Meta events in `metaPixel.ts`, so lead stats and ad signals stay clean.
- Standard landing/bundle shipping and whole-GEL order total normalization live in pure `src/lib/orderPricing.ts` (`STANDARD_SHIPPING_FEE`, `normalizeOrderTotal`, `normalizeOrderAmounts`), applied in `orderService.ts`, landing checkout modals, admin order editors, and mirrored in `normalize-and-score` auto-merges so fractional totals never reach the database or courier COD.
- SKU-specific offer rounding uses `roundLandingSubtotal` in both quantity pricing and COD checkout before shipping normalization, so the popup cannot silently undo rounded offer totals.

- Call Queue demo mode is admin-only, front-end mock, never writes; its isolated screen shares the live card and injects mock data into every action to keep onboarding away from real services.

- SKU-specific fixed packs use shared landingDiscounts for storefront, checkout and operator edits; persist final unit counts and paid line totals so reporting reads agreed money, not catalog multiplication.

- Landing price split tests live in `src/lib/priceTests.ts`: `withPriceTest` reprices the product once in ProductLanding (never the bundle), the arm is sticky per visitor, orders get a `price_test:<sku>_<price>` tag, and staff re-pricing resolves the base through `tierBasePrice`, so quantity edits keep the price the customer saw.

- Repeat-order protection is decided by the DB function `storefront_find_repeat_order` (mirrored in pure `src/lib/repeatOrderRules.ts`) inside `submitCustomerOrder`, before any insert or Meta event; it returns the tracking token only to the device whose `cookie_id_hash` placed the order, because a phone number alone must never open someone's status page.
