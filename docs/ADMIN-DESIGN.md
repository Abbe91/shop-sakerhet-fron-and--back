# ADMIN-DESIGN.md — /admin dashboard redesign plan

_Date: 2026-11-25. Visual/UX reference: the collapsible-sidebar dashboard design prompt,
**adapted** to Säkerhetab (not copied). Awaiting owner approval before building._

**Scope:** look & feel only. No change to business logic, data model, order state machine,
pricing, payment flow, RLS or API contracts. Every current admin feature keeps working.

---

## 1. Design direction (the feel we're taking from the prompt)

1. **Collapsible left sidebar** (wide ↔ icon-only, state remembered), **grouped** nav with
   section headers, active item marked by a left **red accent** + tinted background, and small
   **count badges** (e.g. orders needing action, new consultations).
2. **Topbar / page header** per page: title + short subtitle on the left; page-level actions,
   a notification/"att göra" bell, and the user menu (email · role · logga ut) on the right.
3. **Card-based, rounded-xl, subtle shadow** surfaces with clear hover; generous but **dense,
   table-first** content so the workshop can scan quickly.
4. **Stat cards**: icon chip + big value + a small context line (e.g. "+ vs förra veckan" or
   "att åtgärda"). Used on Översikt and section headers.
5. **Our brand, not theirs**: dark theme only, **red accent `#C1121F`** (our `--primary`),
   **Inter**, our **logo** — identical to the storefront/main site. The prompt's blue becomes
   our red; its light/dark toggle is dropped (we're dark by brand).
6. **Status-driven color**: a small set of status hues distinct from the brand red —
   info = blue, success = green, waiting = amber, error/refund = red-destructive, neutral = gray —
   all **WCAG AA** on our dark surfaces. Reserve the brand red for primary actions + active nav.
7. **Table-first interactions**: sticky header, search, status tabs/filters, sortable columns,
   pagination, row hover, and bulk actions where useful (e.g. export selected to production).
8. **Every view has explicit empty / loading / error states**; **destructive actions
   (refund, cancel, delete) require a confirm dialog**; toasts for action feedback.
9. **Tablet-friendly** (workshop) and **keyboard-friendly**; sidebar collapses on small widths.
10. **Role-aware UI**: the `production` role sees only **Produktion** + order specs, with **no
    prices or customer financials**; `support` is read-mostly; `owner`/`admin` see everything.

---

## 2. Admin design system — components (in `src/components/admin/`)

Built on our existing design tokens (`globals.css` HSL vars) + the `Button`/`cn` we already have.

| Component | Purpose |
|-----------|---------|
| `AdminShell` | Layout: sidebar + main; wires the `(dashboard)` route group (keeps `requireAdmin`). |
| `Sidebar` (+ `SidebarGroup`, `SidebarItem`) | Collapsible, grouped nav, active state, count badges. |
| `Topbar` / `PageHeader` | Title + subtitle + actions slot; "att göra" indicator; user menu. |
| `StatCard` | Icon chip + value + context line; role-aware (hides money for production). |
| `DataTable` | Columns, search, status tabs, sort, pagination, empty/loading/error, optional row selection + bulk actions. (Thin, server-driven; URL-param based.) |
| `StatusBadge` | Maps order/quote/payment/invoice statuses → Swedish label + status hue. |
| `Timeline` | Vertical status timeline (reuses `pickTimeline`/labels). |
| `Card` / `Section` / `Field` | Standard surfaces, section headers, labelled form rows. |
| `FormControls` | Input/Select/Textarea/Checkbox/Toggle styled to tokens (consistent). |
| `ConfirmDialog` | Accessible modal for irreversible actions (refund/cancel/delete). |
| `Toast` (provider) | Action feedback (success/error). |
| `EmptyState` / `Spinner` / `ErrorState` | Shared placeholders. |
| `Money` | Formats öre → "11 915 kr" with incl./excl. moms labels; returns "—" for the production role. |

These replace the ad-hoc markup in the current admin pages. Existing server queries/actions are
reused unchanged — only the presentation layer changes.

---

## 3. Sidebar navigation (Swedish, grouped)

Badges shown where noted. `[prod]` = visible to the production role; everything else is hidden
for production.

- **Översikt**
  - Översikt `/admin`
- **Försäljning**
  - Ordrar `/admin/orders` · badge: antal som behöver åtgärd `[prod sees Produktion instead]`
  - Rådgivning & offerter `/admin/quotes` · badge: nya
  - Kunder `/admin/customers`
  - Fakturor & betalningar `/admin/invoices`
- **Produktion**
  - Produktion `/admin/production` `[prod]` · kanban + deadlines + export
- **Katalog**
  - Modeller & priser `/admin/pricing`
  - Frakt & rabatter `/admin/shipping`
- **Innehåll**
  - Innehåll & e-post `/admin/content`
  - Media `/admin/media`
- **System**
  - Integrationer `/admin/integrations`
  - Inställningar `/admin/settings`
  - Användare & roller `/admin/users`
  - Granskningslogg `/admin/audit`

Footer: **Visa butiken** (→ `/`), user (email · role), **Logga ut**.

---

## 4. Design-prompt section → our modules

| Prompt's generic section | Säkerhetab module |
|--------------------------|-------------------|
| Dashboard / stats cards | **Översikt**: intäkter inkl./exkl. moms, ordrar per status, att-göra idag (att betala / i produktion / att skicka), nya rådgivningar/offerter, leveranser inom ~4-veckors ledtid. |
| Sales | **Ordrar** (list + detail: full gallerspec, prisuppdelning, tidslinje, noteringar, åtgärder: synka betalning, on_hold, statusbyte, återbetalning, produktions-PDF). |
| Products / inventory / SKUs | **Modeller & priser**: modeller A/B/C/E/F (+K/S som info), min/max-mått, stålpris per m²/tjocklek (4–12 mm), tillägg, marginal/moms, prissimulator, prishistorik. |
| Analytics / charts | folded into **Översikt** (status-fördelning, att-göra) — no vanity metrics. |
| Members / users | **Kunder** (privat/företag, fakturavillkor B2B 30 dgr, orderhistorik) + **Användare & roller** (admins). |
| — | **Rådgivning & offerter** (consultations + K/S quotes → pris/konfig → bekräftelselänk → konvertera). |
| — | **Produktion** (kanban paid→in_production→ready_to_ship→shipped, deadlines, export för Börjessons Plåt). |
| — | **Fakturor & betalningar** (fakturor, Stripe-/manuella betalningar, återbetalningar, SIE4/CSV). |
| — | **Frakt & rabatter**, **Innehåll & e-post**, **Media**, **Integrationer** (Stripe + webhook-logg/replay), **Inställningar**, **Granskningslogg**. |

---

## 5. Left out from the design prompt (doesn't fit us)

- Light/dark **theme toggle** (we're dark by brand) and the "Pro Plan" account card.
- Inventory / **stock / SKU / variants / subscriptions / reviews** — made-to-measure, none apply.
- Vanity analytics (**Page Views, Bounce Rate, Conversion %** progress bars, "Top Products"
  random prices). Replaced by real "att-göra" + status breakdown.
- Generic "Members"/"Tags"/"View Site as a nav of equals" — mapped to Kunder / removed / moved to footer.

_If any left-out idea seems genuinely useful later (e.g. a lightweight conversion stat), it goes
to `docs/TODO.md` as a suggestion — not built._

---

## 6. Build order (after approval)

1. Design system in `components/admin/` + tokens (StatusBadge map, Money, DataTable, shell).
2. **Reskin existing pages** onto it — Översikt, Ordrar (list+detail), Rådgivning/offerter,
   Modeller & priser — **features unchanged**; verify typecheck/lint/tests/build + show routes.
3. Then the remaining Phase 6 sections on the new system, one checkpoint at a time:
   Produktion → Fakturor & betalningar (incl. refunds) → Kunder (B2B invoice toggle) →
   Frakt & rabatter → Integrationer (webhook replay) → Innehåll/Media/E-post → Inställningar →
   Användare & roller → Granskningslogg.

**Open question:** the header/logo "SÄKERHET" issue (storefront) — I'll align the shop + admin
logo with the current main site as part of step 1. Confirm the main site's current logo is the
one to match (I'll compare the files).
