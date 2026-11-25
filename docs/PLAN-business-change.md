# PLAN — business change: direct purchase + online payment + consultation path

_Date: 2026-11-24. Awaiting owner approval before coding. Payment provider: awaiting choice._

Supersedes the drawing-approval-before-payment flow for standard models. Based on the main
site's real configurator/model data (read-only source of truth).

## 1. Models (correct list)
- **Direct purchase** (configure → price → pay): **A** Rutor, **B** Liggande rektanglar,
  **C** Stående rektanglar, **E** Horisontella ribbor, **F** Vertikala ribbor.
- **Quote-only, stay on the main site**: **K** Egendesignat (/designa), **S** Smidesgaller.
  In the shop these are **cards linking to sakerhetab.se** — no shop checkout.
- **Remove model D** (doesn't exist). Migration drops D (+ its model_options), adds E & F.
  Use the main site's SVG illustrations/photos (E/F already in modelSvgs).

## 2. New standard purchase flow (A/B/C/E/F)
`placed → awaiting_payment → paid → in_production → ready_to_ship → shipped → delivered → completed`
(+ `cancelled`, `refunded`, `on_hold`). **No customer drawing approval.** A production drawing is
still generated internally for the factory; admin can set `on_hold` to query bad measurements.

- **Checkout** shows a full **spec summary**: model, W×H mm, thickness, fast/öppningsbart, hinge
  side, opening direction, lock, mounting, placement, wall material, screw-hole Ø, surface/color,
  rust protection, quantity, price incl./excl. moms.
- **Required checkboxes:** (a) "Jag har kontrollerat måtten och godkänner att gallret tillverkas
  enligt specifikationen ovan"; (b) terms incl. no ångerrätt for made-to-measure.
- Store on the order: confirmed spec snapshot (order_items config), **`spec_confirmed_at`**,
  **`spec_confirmed_ip`**.
- **State-machine change:** add `placed → awaiting_payment`; keep drawing states in the enum (used
  only if ever needed) but out of the standard shop UI. `paid → in_production` auto on payment.
- **Business customers:** payment method "Faktura 30 dagar" offered when admin has enabled it per
  customer (`customers.invoice_enabled`); otherwise same online flow.

## 3. Payments at launch (REAL provider — behind the adapter)
Online payment required day one. **Order marked `paid` ONLY via a verified webhook**, never from the
client redirect. Build on the existing `PaymentProvider` interface + `/api/webhooks/[provider]` +
`webhook_events` (idempotency, signature verify, raw payload) with **test mode, webhooks,
idempotency, refunds**. See §8 for the provider comparison — **waiting for your choice** before integrating.

## 4. Configurator — match the main site 1:1 (port option set/rules/prices; keep our preview)
- **Snabbstart presets:** Rutor standard, Rutor täta, Liggande, Stående, Horisontella ribbor,
  Vertikala ribbor, Anpassad.
- **Plåttjocklek:** 4/6/8/10/12 mm (priced per m² per thickness — already in `thickness_prices`).
- **Funktion:** Fast / Öppningsbart → Gångjärnssida (Vänster/Höger/Övre/Nedre) → Öppningsriktning
  (Utåt/Inåt).
- **Lås:** Inget / Låscylinder / Hänglås.
- **Monteringsmetod:** Väggmontage / Karmmontage / Smygmontage / **Vinkelmontering (+525 kr/galler)**
  with vinkeljärn toggles per side.
- **Placering:** Utomhus/Inomhus. **Väggmaterial:** Betong/Tegel/Trä/Metall/Vet ej (+ tip text).
  **Skruvhål:** Ø 9/11/13/14 mm.
- **Ytbehandling:** Svart RAL 9005 / Vit RAL 9016 / Valfri färg / Galvaniserat; tillval extra
  rostskydd (galvning).
- **Step-by-step UI** (Tillbaka/Nästa + Sammanfattning), main-site look.

**Prices (all already defined — nothing invented):** the only priced options map to existing editable
`extras`: `lackering` (standardfärg) 500, `extraLack` (valfri färg) +500, `galvning` (extra rostskydd)
300, `gangjarn` (öppningsbart) 473, `las` (cylinderlås) 1325, `bygelHang` (hänglås) 525,
`vinkelMontering` 525 (kr excl. moms). **Free options** (spec only): opening direction, hinge side,
wall/karm/smyg mounting, placement, wall material, screw-hole Ø, pattern/preset. _If review turns up
any priced option without a number, it goes to docs/TODO.md — not invented._

**Editable in dashboard:** prices via `extras`/`thickness_prices`/`price_settings` (done). The option
**catalog** (presets, RAL colors, mounting methods, screw-hole sizes, wall materials, placements) moves
into an admin-editable store — proposed `configurator_options` settings (JSON) so labels/availability
are editable without deploy (built in Phase 6 admin).

## 5. Consultation path — "Osäker? Få hjälp innan du beställer"
- Secondary button next to **Köp** on the configurator summary and at checkout: **"Osäker? Skicka din
  konfiguration – vi kontaktar dig."**
- Saves the **full configuration + server price snapshot** as a **consultation** (no payment) with
  name, email, phone, preferred contact time, free-text note, **optional photo** of window/wall.
- Customer gets a confirmation email; admin notified at **info@sakerhetab.se**.
- **Data model (cleanest):** extend `quotes` with **`kind` ('quote' | 'consultation')** + fields
  (`preferred_contact_time`, `photo_url`, `price_incl/ex_moms_ore` already exist, `confirm_token`,
  `spec_confirmed_at`, `spec_confirmed_ip`) and a broadened status set. Reuses the existing
  quote_items config storage, admin pricing, price history and quote→order conversion. Avoids a
  parallel table.
- **Consultation statuses:** `new → contacted → agreed → awaiting_payment → paid → converted`
  (+ `closed`).
- **Admin** edits the configuration/price after talking to the customer (**every change logged**),
  then converts to an order. **Payment is MANUAL**: admin picks bank transfer / Swish / invoice and
  sends a payment-request email (amount, reference/OCR = order number, details from Settings), marks
  paid manually. When the online provider is live, admin can send a **payment link** instead.
- **Before converting**, the customer confirms the final spec via a **secure link** (tokenized, same
  confirmation text as checkout) → proof of measurement approval stored (`spec_confirmed_at/ip`).

## 6. Schema changes (migrations)
1. `models`: delete D (+ cascade model_options); insert E, F (+ their model_options). Update seed.
2. `orders`: add `spec_confirmed_at timestamptz`, `spec_confirmed_ip text`.
3. `quotes`: add `kind`, `preferred_contact_time`, `photo_url`, `confirm_token uuid`,
   `spec_confirmed_at`, `spec_confirmed_ip`; broaden `status` CHECK to include consultation statuses.
4. `customers`: add `invoice_enabled boolean default false`.
5. Storage: private bucket `consultation-uploads` (+ RLS) for photos; signed URLs.
6. `configurator_options` (settings JSON or table) for the editable option catalog.
All applied via `scripts/apply-db.mjs file <path>` (shop project only).

## 7. What changes in already-built code
- **Configurator:** expand to the full option set + step UI + presets; keep live `/api/price` + SVG preview.
- **Checkout:** replace with spec-confirmation + payment-method selection + online payment init; store
  confirmation proof. Drawing-approval UI removed from the standard flow (code/enum kept).
- **Account:** order detail drops the approval panel for standard orders (shows spec + payment status +
  receipt); approval stays only for any legacy/consultation-confirmation use.
- **Quotes/consultation:** new consultation submit + secure-spec-confirmation page.
- **Models pages:** K/S become external links to the main site.

## 8. Payment provider options (SE) — need your choice
| Option | Methods | Pros | Cons | Indicative fees |
|---|---|---|---|---|
| **Stripe** (recommended) | Cards, **Klarna**, **Swish**, Apple/Google Pay — one API | Best DX, test mode, webhooks/idempotency/refunds built-in, one integration for all methods, strong docs | Swish via Stripe relatively new; Klarna-via-Stripe fee set by Klarna | EEA consumer cards ≈ **1.5% + 1.80 kr**; Klarna/Swish per Stripe's method pricing |
| **Klarna** (direct) | Invoice, pay-later, installments, card | Highest SE consumer conversion, familiar "Faktura/Dela upp" | Heavier onboarding, higher fees, separate flow from cards/Swish | ≈ **1.9–3.25% + ~2–4 kr** depending on product |
| **Swish Handel** (direct/PSP) | Swish only | Very popular in SE, low per-tx cost, instant | B2C mobile only; needs Swish merchant agreement + certificate; usually pair with a card provider | ≈ **1–3 kr per transaction** |
| Nets / Svea / Billmate | Cards + Nordic invoice | Nordic-focused, invoice built in | Another integration shape; DX varies | Varies by contract |

**Recommendation:** **Stripe** as the single provider (cards + Klarna + Swish behind one
webhook/idempotency/refund model) — fastest to build safely behind our adapter, best test mode. Choose
**Klarna direct** instead if maximum consumer invoice/installment conversion is the priority. We build
a **test-mode adapter + webhook + idempotency + refunds** now; the live provider slots in on your pick.

## 9. Not in scope here
K (/designa) and S stay on the main site's quote flow (shop links out). The main-site `/designa`
read RPC (docs/proposed-main-site-designs-policy.sql) is only needed if we later import designs into
the consultation path — deferred.
