# TODO — things mocked, derived, or left for human confirmation

Convention in code: `// TODO(sakerhetab): …`. This file is the index of everything
deferred, derived, or needing the owner's confirmation.

## Needs owner / Peter confirmation

- [ ] **4 mm steel price (derived).** Seeded as `4 mm = 6 mm − step (313 kr/m²) = 832 kr/m²`
  (excl. moms). This is a placeholder default — Peter to confirm the real 4 mm cost.
  Editable in admin → Pricing. _(owner: confirm)_
- [ ] **10 mm & 12 mm steel price (derived).** Seeded `10 = 8 + step = 1771`, `12 = 10 + step = 2084`
  kr/m². Carried over from the main site where they are also marked "confirm before next price
  revision". _(owner: confirm)_
- [ ] **Add-on costs.** `lackering 500, galvning 300, extraLack 500, gangjarn 473, bygelHang 525,
  las 1325, vinkelMontering 525` (kr excl. moms) copied from the main site, where they are marked
  "to be confirmed with Peter". _(owner: confirm)_
- [ ] **Org number & legal company name.** Not final. Kept as editable `settings`; legal pages are
  drafts marked `<!-- REVIEW: legal -->`. _(owner: provide final values + legal review)_

## Divergences between the main site and the shop (do NOT edit the main site here)

> Per owner instruction (2026-11-24): never edit the main-site repo from the shop. Differences are
> listed here for the owner to reconcile in the main site separately.

- [ ] **Models.** Shop uses **A, B, C, D, K, S**. Main site `quote_requests` CHECK allows
  `A, B, C, D, unsure` (no K/S as data codes; S added later via migration `20261121_add_model_s`,
  custom/EF via other migrations). If a `/designa` handoff sends a model code the shop doesn't map,
  the shop treats it as a custom/quote. _(owner: align main site model codes if desired)_
- [ ] **Thickness.** Shop uses **4, 6, 8, 10, 12 mm for all models**. Main site `quote_requests`
  historically constrained thickness to `4, 6, 8` then widened via later migrations
  (`20261121_add_4mm_12mm_thickness`). Confirm the main site now allows 10/12 so imported designs
  don't fail validation. _(owner: verify main site)_

## Mocked / dev-adapter now, real integration later

- [ ] **PaymentProvider** — only `manual` (bank transfer / mark-as-paid) + `invoice` (B2B 30 days net)
  at launch. Stripe / Klarna / Swish / Nets later. _(Phase 7)_
- [ ] **ShippingProvider** — only `table_rate` (admin-editable rules) at launch. PostNord / Schenker /
  DHL / Bring / Budbee later. _(Phase 7)_
- [ ] **AccountingProvider** — CSV + SIE4 export only; Fortnox / Visma later. _(Phase 7)_
- [ ] **AnalyticsProvider** — no-op until cookie consent; GA4 / Meta Pixel later. _(Phase 8)_
- [x] **Discount-code redemption at checkout — DONE (2026-11-26).** Server-authoritative:
  `lib/orders/discounts.server.ts` validates a code (active, in window, scope, usage_limit vs
  used_count) and prices it against the goods subtotal incl. moms; `computeCheckout` applies it,
  `createOrder` stores `discount_code`/`discount_ore` on the order (migration 0012) and increments
  `used_count`. Kassa has a code field; the discount shows on the summary, order page, account page
  and the receipt PDF. Gated test `discounts.test.ts`.

## Admin content / CMS

- [ ] **Content-pages editor (FAQ / legal / texts).** `content_pages` exists in the DB and the
  storefront reads it, but there's no admin editor yet — /admin/content currently manages the
  **media library** only. Add a rich-text/markdown editor + publish toggle for content_pages.
  _(next admin checkpoint)_
- [ ] **Attach media to models/content.** The media library (upload/alt/delete, public URLs) is
  live; wiring those URLs into model images / content blocks / email bodies is a follow-up.

## Kampanjer (e-postmarknadsföring)

- [ ] **Scheduled-campaign dispatcher.** `/api/cron/campaigns` sends due scheduled campaigns but needs
  an external trigger: set `CRON_SECRET` and point a scheduler (Netlify Scheduled Function or Supabase
  pg_cron + pg_net) at `POST /api/cron/campaigns` with `Authorization: Bearer <CRON_SECRET>` every ~5 min.
  Until then, "Skicka nu" works and "Schemalägg" just stores the time. _(owner/deploy)_
- [ ] **Resend for real sends + stats.** Verify the `info@sakerhetab.se` domain in Resend (SPF/DKIM),
  set `RESEND_API_KEY`, and add a webhook to `/api/webhooks/resend` with `RESEND_WEBHOOK_SECRET` to get
  delivered/opened/clicked/bounced stats + auto-suppression. In dev everything logs instead. _(owner/deploy)_

## Platform notes

- [x] **Next.js security advisory — DONE (2026-11-24).** Bumped **both** repos to the latest
  patched **13.5.11** (shop branch `phase-2-foundation`; main site branch
  `chore/next-security-patch-13.5.11`). The `next@13.5.1` deprecation/security warning is gone;
  both repos typecheck + build green. Branches committed, **not pushed** — owner to review & merge.
  Note: `npm audit` still reports other advisories only fixed by leaving the 13.x line (→16, a
  breaking major) — out of scope given the main-site-parity decision; revisit if/when both repos
  move off Next 13 together.
- [ ] **Supabase Node engine.** `@supabase/storage-js` wants Node ≥22; local dev is on Node 20
  (warning only, builds fine). Netlify build image should use Node ≥20; confirm at deploy. _(Phase 8)_
- [ ] **Next.js pinned to 13.5.1** to match the main site exactly (enables reuse of its pricing &
  configurator code). The repo was scaffolded on Next 16.3.5; `AGENTS.md`'s auto-generated
  "This is NOT the Next.js you know" block came from that scaffold and no longer applies once pinned
  to 13.5.1 (its generator, `generate-agent-files.js`, does not exist in Next 13). _(see AGENTS.md note)_

## Accounting export

- [x] **SIE4 export — DONE (2026-11-27).** `/admin/invoices/sie4?from&to` generates SIE4 (#VER per
  document) using BAS-standard **default** accounts: 1930 bank, 1510 kundfordringar, 3001 försäljning
  25%, 2611 utg. moms 25% (`src/lib/admin/sie4.ts`). _Owner/accountant: confirm these accounts and/or
  provide a custom mapping — then make them a Settings field so SIE4 uses your real chart of accounts._
