# PLAN — shop.sakerhetab.se

_Phase 1 deliverable. Date: 2026-11-24._ Companion to [`AUDIT.md`](./AUDIT.md).

> **Status: awaiting owner approval before any feature code is written (mission §3).**

---

## 1. Architecture decision (confirmed 2026-11-24)

**Build the shop custom on Supabase + Next.js**, matching the main site — not headless WooCommerce.

**Why:** Säkerhetab sells *nothing* in standard sizes. Every order is made-to-measure and flows
through **draw → customer approves → pay → produce (~4 weeks)**, with K/S and out-of-range configs
going to **quote → converted to order**. WooCommerce's catalog + immediate-checkout model fights all
of this; we'd rebuild pricing, the state machine, drawing approval, and quote conversion as custom
code *anyway*, while running a second backend (WordPress) alongside the main site's Supabase. A custom
Supabase build gives: exact fit to the mission's spec (state machine, adapters, öre money, RLS, SIE4);
one stack/brand/data plane shared with the main site; reuse of the main site's **price logic**,
**configurator libs**, **design tokens**, and **/designa** Supabase data. The existing WooCommerce
storefront (generic, off-brand) is discarded.

---

## 2. Target stack

| Concern | Choice (match main site) |
|---------|--------------------------|
| Framework | Next.js App Router (align version with main site; pin before build) + TypeScript **strict** |
| Backend | Supabase: Postgres + Auth + Storage, **RLS on every table** |
| UI | Tailwind + shadcn/ui (Radix + CVA), `lucide-react`, tokens from AUDIT §2.2 |
| Forms/validation | `react-hook-form` + **Zod at every boundary** (forms, API routes, webhooks) |
| Money | **integer öre**, currency SEK, VAT rate per line — never floats |
| Email | `EmailProvider` adapter (Resend or Supabase edge fn), Swedish templates |
| PDF | `pdf-lib` (production order, invoice, receipt) — same lib as main site |
| Tests | **vitest** unit + **Playwright** E2E |
| Deploy | Netlify, subdomain `shop.sakerhetab.se` |
| Secrets | env vars only; nothing sensitive under `NEXT_PUBLIC_`; documented `.env.example` |

---

## 3. Folder structure & module boundaries

```
src/
  app/
    (shop)/                 # storefront: home, modell/[model], konfigurator, varukorg, kassa, offert
    konto/                  # customer account: orders, drawing approval, invoices
    spåra/                  # order tracking w/o account (order no + email)
    (legal)/                # köpvillkor, integritetspolicy, cookies, leverans, garanti
    admin/                  # dashboard (role-gated, server-enforced)
    api/
      price/                # server-side price calc (never trust client)
      checkout/ quote/ upload/
      webhooks/[provider]/  # signed, idempotent ingestion
    opengraph-image.tsx, sitemap.ts, robots.ts
  lib/
    pricing/                # PORTED from main site; coefficients read from DB (price_settings…)
    configurator/           # geometry/model/validation reused from main site + modelSvgs
    orders/stateMachine.ts  # transitions + guards + logging (100% test target)
    integrations/           # adapter interfaces + registry + dev adapters
      payment/ shipping/ accounting/ email/ storage/ analytics/
    supabase/               # browser/server/admin clients (mirror main site lib/supabase*.ts)
    events/                 # outbound event bus (order.placed, payment.succeeded, …)
    money.ts                # öre helpers, VAT, formatting
    i18n/                   # dictionary (sv), no hard-coded copy in components
    validation/             # shared Zod schemas
  components/               # ui/ (shadcn), storefront/, admin/
  types/
supabase/
  migrations/               # SQL files, RLS per table (mirror main site quality)
  seed/                     # seed script: all models, prices, orders in every status
docs/                       # AUDIT, PLAN, ARCHITECTURE, INTEGRATIONS, ADMIN-GUIDE(sv), TODO
```

**Boundaries:** components never compute price or money — they call `/api/price` / server actions.
External services are only reached through `lib/integrations/*` interfaces chosen by a config
registry. Core code emits events; integrations subscribe — new providers never touch core.

---

## 4. Pricing port (reuse, don't reinvent)

Keep `computePrice` **formula identical** to main site (AUDIT §2.3). Change only the *source* of
coefficients: read `TB`, `VAT`, `ROUND_TO_KR`, `STEEL_COST_PER_M2`, `ADD_ON_COST` from Supabase
(`price_settings`, `thickness_prices`, `extras`) instead of `costs.ts`. Pricing stays `server-only`.
Store results as öre. Unit tests assert parity with the main site's pricing `__tests__` fixtures and
cover VAT rounding, the thickness-step rule, and per-line VAT. **Target: 100 % coverage** on pricing,
VAT, shipping rules, and the order state machine (mission §8).

---

## 5. Proposed database schema (Supabase, RLS on all)

Money columns are `integer` öre. Every table: `id uuid pk`, `created_at`, `updated_at`; RLS enabled;
customer tables scoped to `auth.uid()`; admin via `admin_users.role`; writes that set price/status via
`service_role`/server actions only.

**Catalog & pricing**
- `models` — code (A,B,C,K,S), name, description, images, `min/max_width_mm`, `min/max_height_mm`,
  `is_welded`, `requires_quote` (K,S = true), sort.
- `model_options` — per-model allowed options (openable, hinge sides, lock types).
- `thickness_prices` — `thickness_mm` (6,8,10,12), `cost_per_m2_ore`, step metadata.
- `extras` — add-ons (hinge, padlock bracket, lock cylinder, lackering, galvning…), `cost_ore`, active.
- `price_settings` — singleton: `tb`, `vat_rate`, `round_to_ore`, effective-dated; `price_history` for changes.

**Customers & orders**
- `customers` — `type` (private|business), org_nr, vat_nr, invoice terms, link to `auth.users`.
- `addresses` — delivery/invoice.
- `carts` / `cart_items` — config snapshot + price snapshot (server-computed).
- `orders` — number series, `status` (enum state machine), customer snapshot, totals (öre), VAT, shipping.
- `order_items` — **full configuration snapshot + price snapshot** per line, VAT rate per line.
- `order_events` — append-only audit (who, when, from→to, note); drives emails.
- `drawings` — versioned file (private bucket), approval status, `approved_at/by`, change-request comment.
- `quotes` / `quote_items` — K/S/custom + designs from `/designa`; admin sets price; convert → order.

**Money out / fulfilment**
- `payments` — provider, status, amount öre, external ref, idempotency key.
- `invoices` — numbering series, status (sent/paid/overdue), PDF ref, due date (B2B 30 days net).
- `shipments` — carrier, tracking, label ref, status.
- `shipping_rules` — table-rate editor: weight/zone/postcode-prefix/size → price öre.
- `discount_codes` — %/fixed, validity, usage limits, privat/företag scope.

**Platform**
- `content_pages` / `media` — admin-editable content + media library.
- `settings` — company info (org nr, name, address, phone, email, bankgiro), VAT, delivery text, install area.
- `admin_users` (roles: owner, admin, production, support) + `audit_log`.
- `webhook_events` — raw payload, provider, signature-verified, idempotency key, processed flag (retry-safe).
- `email_templates` — editable Swedish templates.

State machine (enforced in `lib/orders/stateMachine.ts`, mirrored by a DB enum + transition guard):
`draft → placed → drawing_in_progress → awaiting_customer_approval → approved → awaiting_payment →
paid | invoiced → in_production → ready_to_ship → shipped → delivered → completed`,
plus `cancelled`, `refunded`, `on_hold`. Every transition writes `order_events` and may emit an event.

---

## 6. Integration adapters (ship dev adapters now, real ones drop-in later)

| Interface | Methods | Dev adapter today | Planned |
|-----------|---------|-------------------|---------|
| PaymentProvider | createPayment, getStatus, refund, handleWebhook | **manual** (bank/mark-as-paid) + **invoice** (B2B 30d) | Stripe, Klarna, Swish, Nets/Svea |
| ShippingProvider | quote, createShipment, getLabel, track, handleWebhook | **table_rate** (editable rules) | PostNord, Schenker, DHL, Bring, Budbee |
| AccountingProvider | export orders/invoices/customers | **CSV + SIE4** | Fortnox, Visma |
| EmailProvider | send(template, data) | dev log + Resend | — |
| StorageProvider | upload, signedUrl | Supabase Storage (private) | — |
| AnalyticsProvider | track (consent-aware) | no-op until consent | GA4, Meta Pixel |

Webhooks: `/api/webhooks/[provider]` → verify signature → store raw in `webhook_events` → idempotent
processing → emit internal events. Outbound event bus lets new integrations subscribe without core edits.

---

## 7. Phased plan with checkpoints

Each phase on its own branch; small commits; nothing to `main` without owner OK. A phase is "done"
only when `lint`, `typecheck`, `test`, `build` all pass with zero errors.

- **Phase 1 — Audit & plan (this doc).** ✅ → _await approval._
- **Phase 2 — Foundation.** Next.js/TS strict, Tailwind + shadcn + tokens, Supabase clients, Zod base,
  `.env.example`, money/i18n libs, brand Header/Footer matching main site, copy & optimize assets.
  _Checkpoint:_ themed shell renders; typecheck/lint/build green.
- **Phase 3 — Data model & pricing core.** ✅ (branch `phase-3-data-pricing`) — migrations `0001–0007`
  with RLS on every table + seed (`supabase/`); `lib/pricing` ported to öre with DB-injectable
  coefficients (seed fallback) + Zod `/api/price`; order state machine (`lib/orders`). _Checkpoint met:_
  **100 % unit coverage** on pricing/VAT/state (72 tests); typecheck/lint/build green. Migrations not yet
  applied to a real Supabase project (pending provisioning + sign-off, §9).
- **Phase 4 — Storefront.** Home, model pages, configurator + live SVG preview + measuring guide, cart,
  `/designa` import, quote flow. _Checkpoint:_ configure → price → add to cart works; Lighthouse ≥ 90.
- **Phase 5 — Checkout & accounts.** Privat/företag checkout, terms + ångerrätt checkbox, shipping quote,
  order confirmation + email; customer account, drawing approval, pay-after-approval, order tracking.
- **Phase 6 — Admin dashboard.** Overview, orders + state transitions, drawing upload/send, production
  board, quotes → order, pricing editor + simulator, customers, invoices (PDF/SIE4), shipping rules,
  discounts, content/media, email templates, integrations viewer, settings, users/roles, audit log.
- **Phase 7 — Integrations & webhooks.** Adapter registry + dev adapters wired end-to-end; webhook
  ingestion; outbound events.
- **Phase 8 — Hardening & delivery.** Legal pages (REVIEW-marked), SEO/schema/sitemap, cookie consent,
  rate limiting, secure headers, Playwright E2E (configure→checkout→drawing→approve→pay→ship), docs,
  Netlify + DNS. _Checkpoint:_ full quality bar green; manual test script delivered.

---

## 8. Decisions (confirmed by owner 2026-11-24)

1. **Models.** Keep **all six**: A (Rutor), B (Liggande), C (Stående), **D (Runtnät fyrkant)**,
   K (Egendesignat), S (Smidesgaller). **A, B, C, D** are configurable with direct pricing;
   **K and S are quote-only** (pris enligt offert). All models **except S** are cut from one steel
   plate; **S is the only welded model**. Model D is migrated from the main site as a normal standard model.
2. **Thickness.** **4, 6, 8, 10, 12 mm for ALL models.**
3. **Pricing.** `TB = 0.50`, `VAT = 0.25`, round **up to nearest 10 kr**, step **313 kr/m²**. Seed with
   the main site's current numbers. `10 = 8 + step`, `12 = 10 + step`; **`4 = 6 − step` as a default,
   flagged in `docs/TODO.md`** for Peter to confirm. Every coefficient is **editable in the dashboard**,
   and **every change is logged in price history**. Main-site data differences are listed in `docs/TODO.md`
   (never edit the main site from here).
4. **Legal/company.** Org number + legal name kept as editable `settings`; legal pages are
   `<!-- REVIEW: legal -->` drafts.
5. **Payments at launch.** **manual (bank transfer / mark-as-paid) + invoice (B2B, 30 days net)** only;
   Stripe/Klarna/Swish as later drop-ins.
6. **Customer auth.** **Magic link** for customers; **admin stays email + password** (same as main site).
7. **Email.** **Resend** adapter (behind `EmailProvider`).
8. **`/designa` handoff.** Import a design **by ID** from the **shared Supabase project, read-only**.
9. **Next.js version.** **Pin to the main site's major (13.5.1)** for code-sharing parity.

Each non-pricing default (5–8) will be re-confirmed by the owner at its own phase.

---

## 9. What I will NOT do without sign-off

Run migrations against a real Supabase project, touch the main site repo, or push to `main`.
Each phase stops at its checkpoint for owner review.
