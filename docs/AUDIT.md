# AUDIT — shop.sakerhetab.se

_Phase 1 deliverable. Date: 2026-11-24. Author: engineering (Claude)._

This document maps **what exists today** in the webshop repo and in the main-site
repo, and lists the gap between that and the mission brief. The companion
document [`PLAN.md`](./PLAN.md) proposes the target architecture and phased plan.

> **Decision (confirmed by owner, 2026-11-24):** the shop will be rebuilt on the
> **same stack as the main site — Supabase + Next.js** — not continued on headless
> WooCommerce. See PLAN.md §1 for the rationale. This audit records the WooCommerce
> code as *to-be-replaced*, and the main site as the *reference to align with*.

---

## 1. The existing webshop repo (`E:\Github\sakerhetab-shop`)

### 1.1 Stack

| Area | Current |
|------|---------|
| Framework | Next.js **16.3.5** (App Router), React **19.2** |
| Language | TypeScript 5 |
| Styling | Tailwind v4 (`@tailwindcss/postcss`) — **no design tokens wired up** |
| Data layer | **Headless WooCommerce** via WPGraphQL — `graphql-request` + `@apollo/client` |
| Auth | WooCommerce JWT (`login` mutation → `authToken`) — not implemented in UI |
| Backend | WordPress + WooCommerce at `shop.sakerhetab.se` (one.com), GraphQL at `/graphql` |
| Tests | **None** |
| Env | `.env.local` present (gitignored); no `.env.example` |
| Deploy | Not configured in repo (no `netlify.toml`) |

### 1.2 Files that exist

```
src/
  app/
    layout.tsx, page.tsx            # home (generic placeholder, OFF-BRAND)
    produkter/page.tsx              # product list (WooCommerce)
    produkter/[slug]/page.tsx       # product detail (WooCommerce)
    varukorg/page.tsx               # cart (WooCommerce)
    api/cart/route.ts               # cart read (WPGraphQL session)
    api/cart/add/route.ts          # add to cart
    faq/, om-oss/, kontakt/, leverans/, returpolicy/,
    integritetspolicy/, kopvillkor/ # static pages (stubs)
  components/
    Header.tsx, CartProvider.tsx, ProductCard.tsx, AddToCartButton.tsx
  lib/
    graphql-client.ts               # GraphQLClient wrapper
    queries.ts                      # products, cart, checkout, login queries
  types/
    woocommerce.ts
```

### 1.3 What works / what's broken / what's missing

**Works (as a generic WooCommerce storefront):**
- Product list and detail render from WooCommerce if `NEXT_PUBLIC_WORDPRESS_GRAPHQL_URL` is set.
- Cart add/read via WPGraphQL session cookie.

**Broken / off-brand (must not ship):**
- Home page copy contradicts the real business: _"Sedan 1998 · Stockholm"_, _"RC4 / 4 mm"_,
  _"fri frakt över 1 000 kr"_, _"1–3 dagars leverans"_. Reality: **sedan 1990**, **Göteborg**-only
  installation, **made-to-measure 6–12 mm**, **shipping charged**, **~4 veckors leverans**.
- `NEXT_PUBLIC_WORDPRESS_GRAPHQL_URL` is exposed to the client — fine for a public catalog,
  but the whole model is wrong for this business (see below).
- No design tokens: hard-coded hex (`#e8192c`) instead of the brand red `#C1121F`.

**Missing entirely (everything the business actually needs):**
- Made-to-measure **configurator** (model, W×H, thickness, openable/hinge, lock, qty).
- **Server-side pricing** (per-m² per-thickness, 50 % TB, moms toggle). WooCommerce can't price a
  made-to-order grille.
- **Order state machine** (draft → placed → drawing → approval → payment → production → shipped …).
- **Drawing upload + customer approval** flow (the core of this business).
- **Quote** flow for models K/S and out-of-range configs; quote → order conversion.
- **Admin dashboard** (orders, production board, pricing editor, quotes, invoices, content, …).
- **Supabase** anything; **provider adapters** (payment/shipping/accounting/email/storage).
- **öre-integer money**, VAT-per-line, invoice numbering, SIE4/CSV export.
- Tests, seed data, `.env.example`, docs, Netlify config, legal pages with real content.

### 1.4 Verdict

The existing shop is ~16 files of a **generic catalog storefront** on a stack (WooCommerce)
that structurally cannot model made-to-measure + drawing-approval + quote→order. It is
**to be replaced**, not extended. A little is salvageable as reference (page routes/slugs in
Swedish, the dark look-and-feel intent), but the data layer, pricing, and all flows are discarded.

---

## 2. The main site repo (`E:\Github\sakerhetAB`) — reference to align with

> Read-only. Never modified. We **copy assets** and **reuse logic/tokens** from here.

### 2.1 Stack

- Next.js **13.5** (App Router), React 18, TypeScript.
- **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) — Postgres + Auth + Storage + RLS.
- **shadcn/ui** (Radix primitives + `class-variance-authority` + `tailwindcss-animate`), `lucide-react`.
- Forms: `react-hook-form` + `zod` (`@hookform/resolvers`). PDFs: `pdf-lib`. Charts: `recharts`.
- 3D designer: `@react-three/fiber` + `drei` (the `/designa` route).
- Deploy: Netlify (`@netlify/plugin-nextjs`, `netlify.toml`). Tests: **vitest** (`vitest.config.ts`).

### 2.2 Design tokens (the brand — `app/globals.css` + `tailwind.config.ts`)

HSL CSS variables, shadcn convention, `darkMode: ['class']`:

| Token | Value | Note |
|-------|-------|------|
| `--background` | `0 0% 4.3%` | near-black |
| `--foreground` | `0 0% 95%` | |
| `--card` / `--popover` | `0 0% 7%` | |
| `--primary` / `--accent` / `--ring` | `356 85% 41%` | **brand red ≈ `#C1121F`** |
| `--secondary` / `--muted` | `0 0% 12%` | |
| `--border` / `--input` | `0 0% 16%` | |
| `--destructive` | `0 84% 60%` | |
| `--radius` | `0.5rem` | |

Font: **Inter**. Animations defined: `marquee`, `fade-in-up`, `pulse` (red glow), accordion.
**The shop must adopt these tokens verbatim** so it is visually indistinguishable from the main site.

### 2.3 Price logic — THE SINGLE SOURCE OF TRUTH (`lib/pricing/`)

`lib/pricing/{calculate,costs,types}.ts` (+ `__tests__`), marked `import 'server-only'`.

```
areaM2   = widthMm * heightMm / 1_000_000
steelCost= areaM2 * STEEL_COST_PER_M2[thicknessMm]
addOnCost= Σ ADD_ON_COST[id]
costTotal= (steelCost + addOnCost) * quantity + freight
inclMoms = ceilTo( costTotal / (1 - TB) * (1 + VAT), ROUND_TO_KR )   // round UP to 10 kr
exMoms   = round( inclMoms / (1 + VAT) )
```

Constants (`costs.ts`) — **currently hard-coded, marked "confirm with Peter"**:

- `TB = 0.50` (contribution margin), `VAT = 0.25`, `ROUND_TO_KR = 10`.
- `STEEL_COST_PER_M2` (kr/m², excl. moms): `4:832, 6:1145, 8:1458, 10:1771, 12:2084`.
  Step = `1458 − 1145 = 313`; `10 = 8+step`, `12 = 10+step` — matches the mission's pricing rule.
- `ADD_ON_COST` (kr/grille, excl. moms): `lackering 500, galvning 300, extraLack 500,
  gangjarn 473, bygelHang 525, las 1325, vinkelMontering 525`.

> **Implication for the shop:** reuse this *formula* exactly, but the mission requires every
> coefficient to be **editable in the admin dashboard**. So we lift `STEEL_COST_PER_M2`,
> `ADD_ON_COST`, `TB`, `VAT`, `ROUND_TO_KR` out of `costs.ts` constants into Supabase tables
> (`price_settings`, `thickness_prices`, `extras`) and have the pricing module read them.
> The computation stays identical and stays server-only. See PLAN.md §4.

### 2.4 Configurator logic (`lib/grille-configurator/`)

Sub-modules: `config`, `geometry`, `model`, `pricing`, `validation`, `export`, `i18n` (+ `__tests__`).
Plus `lib/modelSvgs.ts` (model shape SVGs) and the `/designa` three.js designer. The shop's
configurator should reuse `geometry`/`model`/`modelSvgs` for the live SVG preview and
`validation` for min/max limits, rather than reinventing them.

### 2.5 Supabase schema (reference for how we write migrations)

`supabase/migrations/` — 21 migrations, careful RLS. Highlights:
- `quote_requests` — one typed column per answer, `source` CHECK (`form|calculator|foretag|exit_popup|designer|ai_generator`), per-column `GRANT INSERT` to `anon`, everything else `service_role` only, RLS enabled. **This is the quality bar for our migrations.**
- `admin_users` (`20261111_add_admin_users`) — the admin auth model to match.
- `design_versions` (`20261122_design_versions`), `storage_rls`, `rate_limits`, assistant tables.
- `supabase/functions/send-quote-email` — edge function pattern for transactional email.

> **Note — model/thickness divergence (open question):** the main site's `quote_requests`
> uses models `A/B/C/D(+custom)` and thickness `4/6/8`. The mission specifies models
> **A/B/C/K/S** and thickness **6/8/10/12**. The mission governs the shop. See PLAN.md §8 Q1.

### 2.6 Assets available to copy into the shop's `public/`

`E:\Github\sakerhetAB\public` (logos, icons, fonts, product/model imagery) and `design-ref/`.
Copy originals untouched, optimize copies to WebP/AVIF. (Full inventory done at start of Phase 2.)

---

## 3. Gap list — existing shop vs. mission requirements

| # | Requirement (mission) | Exists today | Gap |
|---|------------------------|--------------|-----|
| 1 | Supabase backend (Postgres/Auth/Storage/RLS) | No (WooCommerce) | **Build from scratch** |
| 2 | Brand design tokens / shadcn parity with main site | No (hard-coded hex) | Adopt tokens + shadcn |
| 3 | Made-to-measure configurator + live SVG preview | No | Build; reuse main-site configurator libs |
| 4 | Server-side pricing, admin-editable coefficients | No | Port `lib/pricing`, move coeffs to DB |
| 5 | öre-integer money, VAT per line | No | Core data model |
| 6 | Order state machine + audit trail | No | Build |
| 7 | Drawing upload + customer approval flow | No | Build (private bucket, signed URLs) |
| 8 | Quote flow (K/S/out-of-range) + quote→order | No | Build |
| 9 | Cart & checkout (privat/företag, terms + ångerrätt) | Partial (generic WC cart) | Rebuild |
| 10 | Customer account (orders, approvals, invoices PDF) | No | Build |
| 11 | Admin dashboard (orders/production/pricing/quotes/invoices/content/users) | No | Build |
| 12 | Provider adapters (payment/shipping/accounting/email/storage/analytics) | No | Build registry + dev adapters |
| 13 | Webhook ingestion (signed, idempotent, logged) | No | Build |
| 14 | Emails (Swedish transactional templates) | No | Build via EmailProvider |
| 15 | Legal pages (real content, ångerrätt exception, GDPR, cookies) | Stubs | Write drafts, mark REVIEW |
| 16 | SEO (metadata, schema.org, sitemap, robots, OG) | No | Build |
| 17 | i18n-ready dictionary (Swedish now) | No (hard-coded copy) | Build dictionary |
| 18 | Tests (unit 100 % on pricing/VAT/shipping/state machine; Playwright E2E) | None | Build |
| 19 | Seed script, `.env.example`, Netlify deploy, DNS docs | No | Build |
| 20 | Docs (README, ARCHITECTURE, INTEGRATIONS, ADMIN-GUIDE sv) | No | Write |

**Nothing in the current shop satisfies a core business requirement.** The WooCommerce
storefront is replaced; the main site provides tokens, price logic, configurator libs, and a
migration/RLS pattern to reuse.
