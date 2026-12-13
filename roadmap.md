# Roadmap — Mobile checkout keypad
- [x] Keep phone and address action buttons outside scrolling content and above the visible keypad area; open the phone keypad only on tap.
- [x] Three viewport regression tests and mobile intercepted checkout checks pass, including Safari viewport panning and scrolling. No real order or SMS sent; physical iPhone verification remains with the owner.

# Roadmap — New Year bundle refinements
- [x] Restore the standard phone-first popup/address flow with the requested CTA wording; keep the three-line 29 GEL order composition.
- [x] Keep the real 107-order cap while starting the display counter at 77, hide only the visible delivery-fee line, clarify the signal-booster copy, and mix real photo reviews in a slider.
- [x] Add an admin-catalog bundle row whose primary image controls the landing hero; keep it out of storefront sale lists. Twenty tests and intercepted mobile/admin flows pass with nine real mixed photo reviews, correct 29+6 GEL checkout and three order lines; no real order, SMS, upload or catalog-image change was made. Temporary admin access removed.

# Roadmap — New Year 3-product bundle
- [x] Add an isolated `/p/3-nivti-29` configuration and a database-backed 107-bundle cap; cancelled and test orders do not consume stock.
- [x] Build the GenericLanding presentation with catalog-priced gallery, shared demos/trust/FAQ, real three-product reviews and inline Onway-city checkout.
- [x] Save one paid Dana line plus two zero-price gift lines; keep the exact trio in the courier single lane in both export paths, with both functions deployed.
- [x] Add an admin hero-image upload/fallback, regression tests and end-to-end mobile/desktop verification without creating a real order; temporary admin access and test images removed.

# Roadmap — Returned-item details
- [x] Add lazy expandable returned-shipment item lists to each Summary period, using the existing final-decline dates and filters.
- [x] Add an Orders checkbox for optional final-declined rows with light-red highlighting; preserve delivered-only defaults and financial totals.
- [x] Eleven regression tests pass, including gift-only linked shipments; signed-in accountant verified the December 1 count/list match at 107, red returned rows, checkbox removal and CSV status/returned rows with no page errors. Temporary access removed; preview build clean.

# Roadmap — Daily Summary final declines
- [x] Show existing final-declined shipment counts in Summary period rows, subtotal and CSV; no changes to date grouping, fees or payout calculations.
- [x] Signed-in real December daily rows match report counts and sum to 968; CSV has eight aligned columns with matching counts, no page errors, preview build OK, ten accounting regression tests pass. Temporary accountant access removed.

# Roadmap — By SKU final-decline count
- [x] Added final-declined shipment count per existing SKU row and CSV, by selected Tbilisi event dates; money totals and paid-only rows unchanged.
- [x] Isolated SQL tests cover date boundaries, duplicate lines, gifts, future fees and multi-product import fallback. Signed-in real report and CSV verified; camera count independently matches 47, bank total stays 42,610.92 GEL. Temporary accounting access removed.

# Roadmap — Accountant By SKU selling price
- [x] Added a Selling price column to the By product (SKU) report: the money customers paid for the product itself (order total minus their delivery fee) divided by units sold, plus the product money total in the note, the footer CSV and the row CSV.
- [x] Migration 0121 gives every report line its product money with the same price-weighted split the payout split uses, so discounted packs price at what was actually paid and gift lines keep their configured value; a self-check in the migration rolls back if product money stops reconciling.
- [x] Verified on live December data as a temporary accountant: column renders right-aligned with no layout defects, period product money 56,271.95 ₾ equals the independent sum of (order total − delivery fee) over the 2,036 delivered shipments in the report, CSV columns line up (dana 26.16 ₾/unit, 15,824.46 ₾ product money, 13,292.14 ₾ received), money received and every other total unchanged, no page errors. Temporary accountant access removed.
- [x] Test src/test/accountantSkuSellingPrice.test.ts added (4 assertions on the discounted pack, the price-weighted split, the gift line and the failed-fee independence); it needs a disposable PostgreSQL instance, which this sandbox cannot start (initdb fails on a missing dict_snowball), so it was not executed here — the live reconciliation above is the check that ran.

# Roadmap — Call Queue onboarding demo
- [x] Added 18 admin-only local scenarios, shared queue card/search, local item/history/issue/replacement dialogs and undo; live queue is unmounted in demo and active real orders block entry.
- [x] 26 tests passed; signed-in temporary admin exercised call, discounts, confirm/address validation, callback/cancel, issue, history merge/cancel, replacement and search without a shift or any order/function requests. Mobile fits 390px; no page errors, preview clean. Blocked globally mounted cart tracking during demo; temporary admin access removed.

# Roadmap — Remove Dana free gift
- [x] Removed the offer, landing gift blocks and stale checkout gift inclusion; 22 tests pass and mobile/desktop intercepted orders contain only paid Dana units, with no runtime errors and clean preview build.
- [x] Owner approved existing-order cleanup: removed 62 zero-price bottle-cutter gift lines from currently unshipped Dana orders (including one merged order), logged each removal, preserved paid items/totals/statuses; no cached labels existed and future labels derive from remaining order items.

# Roadmap — Courier API batch continuation
- [x] Found published continuation resets totals/batch identity; preserved the original batch, selected orders, tags and cumulative results on both continuation buttons. Five regression tests pass, including a 75-order interrupted upload resumed into the same batch with new leads excluded; preview build clean. Existing batches untouched; no real shipments sent. Publish/refresh required for the live page.

# Roadmap — Orders review breakdown and stable counts
- [x] Added mutually exclusive untouched/opened-uncalled, retry, due/scheduled callback, issue-hold and other totals for the exact Under Review set.
- [x] Migration 0117 replaces count ID downloads/store waterfalls with one access-checked aggregate; preferences and fresh counts load before totals appear, list responses cannot overwrite newer filters, and Confirmed waits for Onway exclusions. Existing account display rules preserved.
- [x] Ten tests pass, including real PostgreSQL category/store/access/1000-row-limit checks. A temporary signed-in administrator verified Store B and three delayed-preference reloads: only loading → correct totals, count requests 263–306 ms (282 ms average), desktop/mobile breakdown and Confirmed list, no page errors. Test access/preferences removed; customer orders unchanged. Full-page reloads still included sign-in/preferences (2.4–2.8 seconds with an artificial 0.8-second preference delay), not claimed instant.

# Roadmap — Product photo reviews
- [x] Extend existing reviews safely with separate manually managed product reviews and private compressed photos; existing 79 reviews untouched.
- [x] Add product-row review counts and mobile-friendly add/edit/hide/delete/reorder management.
- [x] Add a separate ten-minute cached review strip after shared landing trust rows, with expandable text and photo lightbox; fixed reviews, checkout and sticky logic unchanged.
- [x] Eighteen tests pass, including isolated PostgreSQL access/limits/reorder and legacy storage policy regression. Temporary signed-in administrator verified two-photo upload resized to 1200px, editing, reorder, real public readback, lightbox, hiding all reviews and deletion at mobile/desktop sizes; no runtime errors or new overflow. Temporary reviews/photos removed, build clean; no import built.

# Roadmap — Landing reassurance wording
- [x] Replace the inspection placeholder with ხარისხის გარანტია, remove the added returns links and inspection FAQ, and explain cash/card-terminal payment to the courier upon arrival; checkout and sticky visibility unchanged.
- [x] Verified the expanded payment answer and removed items on the mobile keratin-mask page; four policy tests pass, no browser errors, preview build clean.

# Roadmap — Landing offer and trust refinements
- [x] Moved offers below pricing, unified catalog compare prices, removed public SKU labels and excess bottom space.
- [x] Added policy-based FAQ/trust and ten-minute cached real delivered-order counts; inspection remains clearly unconfirmed, delivery uses configured 1–2/2–4 days. Checkout and sticky visibility unchanged.
- [x] 63 tests pass, including disposable PostgreSQL aggregate/privacy checks. Nine real product pages preserve selected two-unit popup state; mobile/desktop checks show no overflow or runtime errors. SKU 0019 has 2,665 delivered orders (2,600+ displayed), configured compare price 48 GEL, and 16px final-button/footer gap. No customer orders submitted.

# Roadmap — Inline landing order buttons
- [x] Add shared inline buttons after offers/reviews and at the content bottom across /p presentations; preserve checkout and quantity state.
- [x] Hide sticky bars while inline buttons intersect, animate transitions, and fix the translucent flash label.
- [x] Verified all inline buttons on eight real product pages, selected quantity in the unchanged popup, mobile/desktop visibility and no overflow; 57 targeted tests passed. No customer orders submitted.

# Roadmap — Callback timing
- [x] Captured exact live tier in migration 0111 and mirrored callback-only due-time eligibility in both modes.
- [x] Shared picker offers 2/3/4 hours and tomorrow with Tbilisi previews and working-hour rollover; custom datetime interpreted in Tbilisi. Quick Review now releases its callback lock too.
- [x] 148 tests pass, including disposable PostgreSQL save/release/next-fresh checks in both modes. Real temporary-account sign-in verified both screens with intercepted order writes; queue advanced to next fresh and Quick Review saved/released. Picker fits desktop/mobile; existing underlying queue page has mobile overflow/bottom-nav interception outside this change. Preview clean; temporary access removed, customer orders unchanged. Live tier execution via read-only tooling is restricted by is_test_order permissions; exact live definition was captured/applied.

# Roadmap — Storefront logo and loading health
- [x] Preserve the last correct logo when the branding settings request fails; three regression tests pass.
- [x] Defer courier-city downloads until checkout opens and remove unused catalog fields, cutting the catalog response from 1.66 MB to 1.45 MB.
- [x] Backend/auth are healthy with no recent database or function errors; browser checks confirm the correct logo survives a failed settings request, initial city requests drop to zero, and opening checkout loads all city pages successfully with no page errors.

# Roadmap — Courier label daily stats and automatic finishes
- [x] Migration 0110 corrects daily totals to order totals including customer delivery and product totals excluding that delivery, with no actual courier-charge dependency or pending message.
- [x] Migration 0109 automatically finishes previously started packing groups on a new group's first print action; preserves reprints, untouched work and other warehouses, without changing orders.
- [x] Eight updated calculation/progress tests pass; signed-in test user verified 4 uploads / 348 orders / 11,925.90 GEL including customer delivery and 10,194.90 GEL excluding it, with no pending charges, mobile overflow or runtime errors. Automatic finishing was verified in isolated live progress records in the prior turn; preview build clean and test access removed.

# Roadmap — Paid deliveries By SKU
- [x] Migration 0104 filters SKU rows, quantities and totals to delivered shipments whose scheduled payout date has arrived; pending and failed-fee deductions removed from tab/CSV, customs names and other reports preserved. No bank-payment confirmation exists in current shipment records.
- [x] Nineteen accountant tests pass, including real PostgreSQL payout-boundary/count/total/access checks. Signed-in temporary accountant download verified nine product rows, Georgian customs names, no deduction rows and exact 94,230.29 GEL row-to-footer total; build clean.

# Roadmap — Accountant payout totals
- [x] Migration 0103 reconciles SKU final total to paid dashboard net; SKU/Summary tables and CSVs show transparent pending/failed-fee adjustments. Delivered-only order/line exports are clearly labeled, financial records unchanged.
- [x] Read summary, sales, SKU, line export, failed-shipment and shared line SQL plus all accountant screens/downloads. Temporary accountant verified dashboard/Summary/SKU/CSVs at 82,998.99 GEL and live store/source/product-filter parity; 23 tests pass, zero runtime errors, test access removed.

# Roadmap — Accountant customs names
- [x] Matched all seven invoice rows: five catalog items and two wholesale-only items. Bottle cutter's reused catalog 0012 requires its exact verified title; wholesale mark 0031 maps to invoice 0012_1. Other products remain explicitly unmapped.
- [x] Added exact column-D invoice names beside website titles in SKU/orders reports and all three CSV exports; financial calculations unchanged.
- [x] Twenty tests passed; Excel audit preserved all seven names exactly. Temporary accountant account verified real SKU/orders views and downloads (4,446 orders / 5,043 lines), zero runtime errors, clean preview build; temporary access removed.

# Roadmap — Call Queue Simple Mode
- [x] Captured exact live tier in migration 0102; selector order unchanged, empty response now includes operator/store eligible count.
- [x] Mirrored safety-only eligibility in both modes, removed unused night-release helper/cutoff, corrected stale gap banner and completion message, updated docs; 159 tests pass and preview build clean. Read-only reconstructed eligibility plus actual SQL rank confirms fresh-first for all four on-shift operators, including 1,334 old-fresh/operator pairs; no order data changed.
- [ ] Verify signed-in operator assignment/completion UI — requesting user has no matching auth account; preview redirects to login, so real operator round trip remains unverified.

# Roadmap — Confirmation scoring race
- [x] Guard scoring/auto-confirm writes and add confirmed-hold trigger; deliberate versioned admin holds and callbacks use an invoker RPC preserving RLS. Audited quick review, queue actions, checkout/address scoring, courier export/send normalization, and relevant database functions; existing orders untouched.
- [x] Deployed normalize-and-score; live trigger/invoker permissions verified read-only, 47 tests passed including delayed-handler races and a disposable PostgreSQL cluster; preview build clean.

# Roadmap — Fresh-first Call Queue
- [x] Apply ordering-only migration in both modes, preserve eligibility/cutoff, mirror pure rules and reorder counters; 95 regression tests and preview build pass.
- [x] Read-only live on-shift SELECTs pass: currently no eligible fresh/due callbacks, so retries are first; actual SQL rank fixture SELECTs verify fresh-first and own/other callback fallback. Signed-in UI check unavailable because requesting user has no auth account; no live assignments or order changes made.

# Roadmap — SMS lead recovery
- [x] Confirm eligible real orders atomically when customers submit a valid tracking-page address; preserve support holds and test isolation.
- [x] Record reminder-linked visits, address entries and confirmations, with admin-only campaign totals in Settings SMS.
- [x] Verify live customer address/confirmation readback, nine tracking tests, twelve validation/isolation tests and rollback-only SQL attribution/protection tests; no SMS sent, all verification orders removed.
- [x] Sent approved Georgian recovery campaign to 311 unique uncalled real customers from the fixed November 12–15 three-day window; all 311 accepted, zero failed/pending, all 311 links carry SMS attribution. Two safety tests pass; customer delivery and response totals accumulate in SMS Settings.

# Roadmap — Courier section

# Roadmap — testtaro tape gift
- [x] Create gift SKU testwebo with uploaded photo and 19 GEL standard value; attach at zero price to testtaro. Mobile gift/photo and checkout verified through hosted asset address; 14 tests pass, no real order submitted.

# Roadmap — Temporary catch-up mode
- [x] Allow and activate zero-minute catch-up gap; add live last-call age/recorded attempts on queue cards/search rows. 73 related tests pass, build clean; live unlocked callable count 38. Signed-in display remains blocked by missing requesting-user auth account (login redirect verified).
- [x] Add isolated catch-up selection/retry rules, admin switch and operator banner without changing normal settings or the held optimisation plan.
- [x] Verify policy and live eligibility, enable catch-up with a 15-minute gap; 37 unlocked callable leads, 23 future callbacks, one assigned at verification.
- [ ] Verify signed-in toggle/banner and no-answer round trip — requesting user has no matching auth account; preview currently redirects to sign-in. UI changes need publishing for existing public operator sessions.

# Roadmap — Queue backlog alternation
- [x] Apply live backlog mixing to selection/rank without changing eligibility or order data; schema and lock clause verified.
- [x] Add backlog_mix admin setting and matching pure policy tests; 227 tests and TypeScript pass, SQL alternation/callback/fallback parity verified. Settings rendering unverified: no matching preview auth account.

# Roadmap — Onway regions and review
- [ ] Fetch and log read-only Onway regions through the proxy; cache and map destinations with refresh support.
- [ ] Require searchable list-selected cities in customer forms without prefill; show normalized quick-view addresses with raw secondary text.
- [ ] Hold only flagged auto-confirmed API orders and add Confirmed-tab review block, editable review screen and safe ambiguous-response resolution.
- [ ] Verify without real Onway mutations; report region coverage and recent held share.

# Roadmap — Telegram scope update
- [x] Disable lead, daily operator and low-stock Telegram alerts; preserve billing reminders. Live retired requests returned 200/sent:false; billing remains every five minutes, retired schedules inactive.
- [x] Notify once per store-B manual Onway fulfillment batch and real API send request; no dry-run alerts. Both functions deployed; no real shipments sent for testing.
- [x] Eight notification-policy tests and five existing shipment tests pass; build clean.
- [ ] Observe manual/API batch notification on next owner-initiated shipment upload — no real shipment may be sent by the agent.

# Roadmap — Onway webhook
- [x] Create service-role-only raw callback log with RLS and no operator access.
- [x] Add GET/POST shared-token callback with background capture, credential redaction and no order/UI changes.
- [x] Six callback tests passed; deployed GET/POST without JWT return 401 for missing/wrong tokens; verified RLS, zero policies, no anon/operator grants and service-role insert access.
- [ ] Verify live authorized capture — awaiting user-created shared ONWAY_WEBHOOK_TOKEN in Project Settings → Secrets; generated secrets cannot be revealed to Onway.

# Roadmap — Billing reminder payment correction
- [x] Reject implausible post-payment balance rebounds and rearm on substantial payments; five tests pass, deployed, restored the observed $185.17 post-payment baseline, and live dry-run blocked the stale $352.94 response without sending an SMS.

# Roadmap — Store policy footer
- [x] Compact the footer with subtle two-column links; verified all six policy back arrows return to the camera page with ad-link parameters intact, no overflow or browser errors.
- [x] Audit existing policy pages and Meta disclosure guidance: no public policy pages/footer exist; Meta requires accurate privacy disclosures and lawful, nonmisleading offers, not a guaranteed anti-ban footer checklist.
- [x] Add six public Georgian policy pages and shared TrendMart-only footer with supplied seller identity and email, 14-day free damaged-on-arrival returns and bank refunds; preserve statutory withdrawal rights rather than forbid all other refunds.
- [x] Verify all six links at 390px without overflow or browser errors; BigMart excluded, checkout/tracking unchanged, 12 targeted tests passed.
- [ ] Complete legal/privacy review — user must supply a customer-support phone and confirm non-damaged return logistics/costs; no tracking-consent controls were added or verified by this footer-only task.

# Roadmap — Mini camera landing and reviews
- [x] Add presentation-only partner stock at 50, scroll drops of 1/2/3 down to 40 and animated scarcity fill; no visible demo label or saved progress, resets on refresh, real inventory unchanged.
- [x] Match the original camera URL to the complete preview content for partner review, including existing demo reviews, count and AI summary; preserve the URL, real usage overlay and checkout.
- [x] Audit persisted camera bump charge: 19 GEL; running subtotal aligned without changing charges.
- [x] Build isolated /p/mini-camera premium variant with shared existing funnel, editable content and real social proof; original URL stays GenericLanding.
- [x] Add secure review tokens, private photo submission, moderation, manual imports and 15 preview-only demo fixtures. Delivered test review submitted once, approved/read publicly with verified badge, hidden, then fixture removed.
- [x] Add manually confirmed batched review-request SMS for delivered camera orders. Authorized count/message preview verified; no messages sent.
- [x] Remove the GPS tracker (0011) post-phone upsell from the SKU 002 camera funnel; the camera presentation now ends at the address step with no upsell sheet, verified at 390px on the ad URL with stubbed writes; other products keep their upsells. Fifteen unit tests pass.
- [x] Verify 390px/desktop camera layout, original URL, exact quantity prices, public/demo privacy and both bump transitions through address/completion with intercepted writes.

- [ ] Populate optional video/day-night images, FAQ answers and box contents — requires user-supplied content; sections remain hidden until filled.

# Roadmap — October 20 shelf stock
- [x] Reset nine products from reported physical shelf counts with audit records, preserving the mini drill's one reserved piece; all nine catalog and override availability flags verified true through public shop reads.
- [x] Replace their ad caps with the previous +20% cancellation buffer and restart selected ad sets immediately; all nine verified ACTIVE with unchanged budgets, fresh counting, enabled order-item trigger and successful live cap-check response.
- [x] Calculate remaining-stock selling value using reported quantities and current catalog prices, excluding delivery.

# Courier tasks

- [x] Approved retiring AI model migration: replaced deprecated models in nine functions only, preserved request behavior, validated nine direct gateway sample responses and exact Georgian address prompt, deployed functions without publishing; no real order or inventory mutations used for verification.

- [x] SKU 0017: add ring-shaped shower-head gift 17GIFT, limited-time gift card and CTA; browser verified uploaded photo and 0 GEL checkout gift with unchanged 5 GEL delivery, no real order submitted.

- [x] Wholesale CRM: select an existing catalog product for a reorder without overwriting its listing
- [x] Both warehouses' shipping marks and copied supplier text use `G888-T4656-####` product identifiers, including existing legacy rows
- [x] Warehouse B copied supplier message contains bilingual warehouse address, contacts, carton mark, and packing instructions; Warehouse A copy remains unchanged

- [x] Migration: shipment columns, batch coverage+conflicts, courier_status_map, courier_alert_settings, RLS+grants
- [x] Retro-remap existing 3,846 shipments into derived_state
- [x] Fix stuck Aug 7 batch (now completed, 2,705 history rows counted)
- [x] import-courier: chunked, crash-safe finalize, status-map states, return linking, order sync
- [x] Import UI: preview counts, conflicts, coverage ranges, "only from date", progress
- [x] Statistics page (delivery rate, resolved share, auto vs operator, product, city, value band, item count, weekly)
- [x] Physical recovery metric (collected / on the way / not registered), overall + per product
- [x] Alerts page + thresholds + nav badge
- [x] Restock view
- [x] Statuses config page + nav group + routes
- [x] Unit tests for return detection, comment parsing, recovery rules
- [ ] End-to-end double-upload test — needs a real courier file uploaded through the admin (no admin session available to the agent)
- [x] Shared per-SKU recovery module (src/lib/courierRecovery.ts) used by Restock + admin Products
- [x] Products page: received back / on the way / in progress columns, sorting, totals, tooltips
- [x] Repair legacy courier-to-order links by normalized order number + customer phone; verify Products totals
- [x] Products recovery summary equals the exact return columns on the currently visible product page

# Roadmap — Operator Stats rebuild

- [x] Add unified operator call-outcome event tracking across quick review, order detail, and bulk actions
- [x] Backfill historical call-outcome events idempotently
- [x] Build paginated Tbilisi-time stats data layer and pure calculation engine with tests
- [x] Rebuild Operator Stats into Overview, Operators, Capacity planner, and Day performance tabs
- [x] Verify Dashboard-aligned day performance, store/operator filters, and mobile layout (typecheck/tests passed; authenticated preview unavailable)

# Roadmap — 0016 wrench current offer
- [x] Set catalog price to 19 GEL, restore default 5 GEL shipping, and replace free-delivery badges with stock-limited urgency copy; verified landing and checkout delivery in the browser (no order submitted).

# Roadmap — 0016 wrench previous free-shipping offer (superseded)
- [x] Free shipping (0₾) for orders where SKU G888-T4656-0016 is the main product (own landing page); upsell add-ons keep other product's shipping
- [x] Georgian free-delivery badge + live countdown to midnight Tbilisi next to price on 0016 page (emerald pill, tabular digits, reduced-motion safe)
- [x] Checkout/order summary: struck-through delivery price → "უფასო" in green for 0016
- [x] Verify at ~390px mobile: badge, timer, 0₾ total on 0016; 001 solar still shows normal fee

# Roadmap — Call sync (phone ↔ PC)
- [x] active_calls table with per-operator RLS + Realtime publication
- [x] Call button in orders list and quick-review modal; write starts before tel: navigation, never blocks dialing
- [x] PC panel (order details + notes) on phone-initiated calls; full-screen one-tap dial overlay on PC-initiated calls
- [x] +995 tel: normalization, 30s freshness window, same-device suppression, header "Call sync: connected" indicator
- [ ] Authenticated end-to-end realtime test — minting a session for info@bigmart.ge needs user approval; verify on two real devices instead

# Roadmap — Telegram owner alerts
- [x] Keep new-lead notifications only; creation trigger requires pending_details, no alert on subsequent completion updates.
- [x] Send daily operator summary at 19:00 Asia/Tbilisi with canonical calls, first/last recorded activity, handled orders and outcomes; six tests pass, real historical totals verified and live preview returned 200.
- [x] Notify owner once on courier bulk import applying-to-completed/partial transition, including authenticated actor/file/result counts; real 74-order historical batch preview returned 200 without changing orders.
- [x] Earlier bulk alert observation task superseded by the Onway-only scope update above.
- [x] Telegram connector linked; bot @Deliveryquestbot, owner chat 6441625882 confirmed with a test message
- [x] New-order alert trigger + `telegram-alerts` edge function (items, total, COD note)
- [x] Low-stock digest every 15 min at ≤50 pieces, 24h re-reminder, gift SKUs excluded — live run delivered 40-product alert
- [x] Billing reminders now also send to Telegram as SMS backup; milestone advances when either channel delivers
- [x] New-order alert observation retired — owner disabled all lead/order Telegram alerts.

# Roadmap — Make Replacement
- [x] Replacement-only flow: pick delivered order + items + reason; one atomic step creates free replacement linked to the old order and closes the lead as converted.
- [x] Courier note "REPLACEMENT for #old — free"; history panel shows 🔁; tests and rolled-back DB test pass.
- [x] Listed existing return records that point at a cancelled lead (left unchanged).

# Roadmap — Wood-disc landing
- [x] Make the timer repeat every 15 minutes, remove the price-effect note and leave catalog prices untouched; full cycle verified in browser, 13 tests pass, build clean; invented reviews retain clear identification; not published.
- [x] Add the uploaded grinder MP4 below the first order form with a one-second poster, full-width portrait framing and visible-only playback; mobile/desktop, offscreen pause and reduced-motion tap verified using live CDN media (localhost does not serve asset URLs); 12 tests pass; not published.
- [x] Refine hero, comparison and collapsible specs; replace top CTA with a non-expiring-price timer, remove safety section, and show clearly identified review examples publicly. Verified 360px/390px/desktop, quantity selection and phone modal; 12 tests pass, build clean; not published.
- [x] Register the real wood-disc product and isolated workshop presentation, shared checkout and 16 GEL bump.
- [x] Add editable demo media/content and product-scoped reviews with 12 preview-only samples.
- [x] Verify mobile/desktop, quantity modal totals and intercepted phone/bump/address flow; 300 tests pass, build green; not published.
- [ ] Verify signed-in admin editor/save and review filter — requesting user has no app account and temporary-account approval is unavailable; no real operational order placed.

# Roadmap — Scratch phone capture
- [x] Popup phone step, scratch_leads table + dedupe/link, one-tap checkout, ScratchLead event, tester mode, operator tab, tests.
- [x] By SKU shows only money received in the bank (paid-out deliveries minus Onway failed-delivery charges already taken, split per product); total matches dashboard 82,998.99; sped up accountant reports that were timing out.

# Roadmap — Selected security findings and testdana prices
- [x] Verified testdana whole-lari quantity totals and corrected checkout to share offer rounding.
- [x] Reviewed only the eight selected findings. Migrations 0118/0119 restrict public settings to four storefront keys, protect internal product statistics and require administrator authorization throughout queue-setting edits; replaced the exposed legacy Telegram credential. Public catalog/config/categories/availability warnings dismissed as intentional reads; no catalog or order data changed.
- [x] Seventeen isolated PostgreSQL tests passed, including hidden-photo denial and a queue write-time authorization-loss test. Real temporary-user checks verified nonstaff denial and administrator settings access; temporary administrator grant removed. Follow-up scan confirms the three fixed findings are absent.
- [x] Visible manual review photo warning dismissed through the approval-enabled security tool: only photos attached to visible reviews are publicly readable, while hidden/unreferenced files stay private. All eight selected findings handled; no active findings remain.

- [x] Rounded dana quantity prices to 29/47/57 GEL, including checkout; other SKU tier prices unchanged.

# Roadmap — New Year landing presentation
- [x] Matched the reference with a compact black/gold/red gift-and-fireworks bar, gentle icon animations and reduced-motion support; verified 320/360/390/1280px fit, zero browser errors, clean preview and 23 passing landing tests. Offer timers and checkout unchanged.
- [x] Replaced flash-price bars with a 36px forest-green/gold New Year band and seasonal price messaging; compact timers near offers and lower content share the original session deadline.
- [x] Added small tree/sparkle logo accents across shared/custom /p layouts; prices, checkout and sticky-button visibility unchanged.
- [x] 56 landing tests passed; eight product presentations checked at 360/390/1280px, seasonal elements fit without overflow, order popups preserve selected offers, timer ticks and persists on reload. Existing offscreen carousel/decorative overflow on some narrow pages and unavailable localhost asset media are unrelated; no order submissions made.

# Roadmap — Dana unconditional scratch gift
- [x] Added a presentation-only scratch reveal with optional saved phone; the gift block and one zero-price bottle-cutter order item stay unconditional, with a guard against checkout before gift data loads.
- [x] Owner clarified 0012_1 is a bin: resolved its glass bottle cutter to catalog SKU G888-T4656-0012; catalog and inventory unchanged.
- [x] 38 targeted tests pass; real dana mobile/desktop pages show the gift and scratch card without overflow. Intercepted checkout writes verify the exact zero-price gift after skipping and completing the scratch/phone step; no real orders created, no page errors, preview build clean.

# Roadmap — Stikeri Option A
- [x] Set exact 1/3/4-piece offers at 24/37/47 GEL with explicit final quantities and simple deal copy.
- [x] Verified saved order/line revenue and operator quantities; labels show only stikeri and total pieces. Unchanged quantity saves preserve legacy prices; existing orders untouched.
- [x] 76 targeted tests pass; mobile/desktop selections and both intercepted checkout flows preserve 3/37/43 and 4/47/53 quantities/subtotals/COD. Deployed both label consumers; preview build clean. No real orders or SMS sent.
