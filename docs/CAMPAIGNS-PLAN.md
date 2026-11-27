# Kampanjer (e-postmarknadsföring) — plan

Status: **DRAFT — awaiting owner approval.** No code written yet.
Scope: a new admin module **Kampanjer** placed under **Kunder & CRM** in the sidebar, plus the
storefront/consent touchpoints it needs. Built on the existing email pipeline (`email_messages`,
`sendLoggedEmail`, `getEmailProvider` → Resend/dev), `discount_codes`, `media`, `customers`, and the
admin design system. Swedish UI, role-based, audit-logged, tested.

This plan maps 1:1 to the five requirement areas in the brief and ends with a phased build order and
the decisions I need from you before building.

---

## 0. Principles (GDPR / marknadsföringslagen)

- **Consent is explicit and opt-in.** Marketing e-mail only to contacts with a recorded, affirmative
  consent (unchecked checkbox the user actively ticks) **or** a confirmed double-opt-in newsletter
  signup. No pre-ticked boxes, ever.
- **Proof is stored** for every consent/withdrawal: timestamp, source, IP, and the exact consent text
  version shown. Append-only trail (`marketing_consent_events`).
- **Transactional ≠ marketing.** Order/payment/consultation e-mails are unaffected by unsubscribe and
  never gated by consent. Only campaign e-mail respects consent + suppression.
- **One-click unsubscribe** in every campaign (link + `List-Unsubscribe` + `List-Unsubscribe-Post`
  header). Unsubscribe is immediate and permanent — a contact is **never** auto-re-added; re-subscribe
  requires a fresh explicit action.
- **Suppression list** for hard bounces and spam complaints — those addresses are never sent to again.
- **Soft opt-in** (existing customers): supported **only** as a separate flag, **off by default**, with
  an in-UI explanation of the legal basis (offered an opt-out at purchase, similar products). Never
  enabled silently; owner must turn it on per contact or via a reviewed bulk action.
- **Data minimisation & erasure**: a contact can be fully deleted; consent events are retained only as
  long as needed to prove lawful basis, then purgeable.

---

## 1. Subscribers & consent

### Data model (new migration `0015_marketing`)
- `marketing_contacts` — one row per e-mail (the subscriber store; may or may not be a customer)
  - `id`, `email citext unique`, `name`, `customer_id` (nullable link to `customers`)
  - `consent_status` text: `none | pending | subscribed | unsubscribed`
  - `consent_source` text: `checkout | account | consultation | footer | manual | import`
  - `consent_at timestamptz`, `consent_ip text`, `consent_text_version text`
  - `soft_optin boolean default false` (separate, off by default)
  - `double_optin_token text`, `confirmed_at timestamptz` (footer signups → pending until confirmed)
  - `unsubscribed_at timestamptz`, `unsubscribe_token text` (stable per contact for 1-click)
  - `suppressed boolean default false`, `suppression_reason text` (bounce/complaint)
  - `tags text[]`, `city text`, `postcode text` (snapshot for segmenting), timestamps
- `marketing_consent_events` — **append-only proof**
  - `id`, `email`, `type` (`subscribe | confirm | unsubscribe | soft_optin | import | resubscribe`),
    `source`, `ip`, `text_version`, `created_at`, `actor` (for admin/manual actions)
- RLS: admin-only for both; writes via service role (public consent writes go through server actions).

### Consent capture touchpoints (storefront)
Each shows the **exact text** (versioned): *"Ja, jag vill få erbjudanden och nyheter från Säkerhetab
via e-post."* Unchecked by default.
1. **Checkout** (`CheckoutForm`) — a marketing checkbox separate from the required terms boxes. On
   order, if ticked → `subscribed` (source `checkout`, with IP + text version).
2. **Konto** (`/konto`) — a toggle to subscribe/unsubscribe at any time.
3. **"Osäker?" / Rådgivning** (`/radgivning`) — optional checkbox (source `consultation`).
4. **Footer newsletter signup** (storefront `Footer`) — e-mail field → **double opt-in**: creates a
   `pending` contact + sends a confirmation e-mail with a tokenised confirm link
   (`/nyhetsbrev/bekrafta/[token]`); only on confirm does it become `subscribed`.

### Unsubscribe & suppression
- `/avprenumerera/[token]` (GET = one-click, also handles `List-Unsubscribe-Post`) → immediate
  `unsubscribed`, logs a consent event, shows a confirmation page with a "subscribe again" option.
- Resend webhook (`/api/webhooks/resend`) marks hard bounces/complaints → `suppressed`.
- Campaign recipient computation **always** excludes `unsubscribed`, `suppressed`, `pending`, `none`.

### Email provider changes (small)
- Extend `EmailMessage` with an optional `headers` map; `createResendProvider` passes `headers`
  (for `List-Unsubscribe`) and a `reply_to`. Dev provider logs them. No change to transactional sends.

---

## 2. Prenumeranter page (`/admin/kampanjer/prenumeranter`)

- Table: namn/e-post, **consent status** (badge), källa, datum, taggar, privat/företag, ort/postnr,
  **antal ordrar**, **senaste order**. (Orders/city joined from `customers`/`orders` by e-mail, same
  pattern as Kunder.)
- Filters: status, källa, privat/företag, ort-prefix, taggar, köpt/ej köpt, fritext.
- **Saved segments** (`segments` table: `name`, `criteria jsonb`). Seeded presets:
  - *Göteborgsområdet* (postnr-prefix 40–47), *Företag/BRF* (type business / tag), *Köpt senaste 12 mån*,
    *Aldrig köpt*, *Rådgivning utan köp*.
- A **pure, tested segment engine** (`lib/marketing/segment.ts`): criteria → predicate over a contact
  projection (consent, type, postcode prefix, orders count, last-order window, has-consultation-no-order,
  tags). Used by both the Prenumeranter filter and campaign recipient counting.
- **CSV import** — requires choosing a `consent_source` + confirming the uploader has lawful consent;
  rows become `subscribed` with source `import` + a consent event. Dedupe by e-mail. **CSV export.**
- Per-contact actions: add/remove tags, toggle `soft_optin` (with the legal explainer), unsubscribe,
  delete. All owner/admin, audit-logged.

---

## 3. Kampanjer (`/admin/kampanjer`)

### Data model
- `campaigns` — `name`, `subject`, `preview_text`, `from_email` (default `info@sakerhetab.se`),
  `from_name`, `segment_ids uuid[]` (or `all_consented`), `template_key`, `blocks jsonb` (builder doc),
  `discount_code_id` (nullable), `utm jsonb`, `status` (`draft | scheduled | sending | sent | cancelled`),
  `scheduled_at timestamptz`, `timezone` (Europe/Stockholm), counts (sent/delivered/opened/clicked/
  unsub/bounced), `created_by`, timestamps.
- `campaign_recipients` — `campaign_id`, `email`, `status` (`queued | sent | delivered | opened |
  clicked | bounced | unsubscribed | failed`), `message_id`, `sent_at/opened_at/clicked_at`. Drives stats
  and prevents double-send on resume.
- `campaign_events` — raw Resend webhook events (open/click/bounce/complaint) for the audit/debug trail.

### Create campaign
- Name, subject, preview text, sender, **segment(s) or all consented** → **live recipient count**
  (segment engine, already excluding unsubscribed/suppressed/unconfirmed).
- **Visual email builder** (block-based JSON → responsive table-HTML renderer `lib/marketing/render.ts`):
  branded blocks — **logo header, hero image (pick from Media), heading, text, button, model cards with
  "från"-price** (price from `computePrice` min config), **discount code block**, **footer** (company
  info from Settings + physical address + unsubscribe link). Pure renderer → unit-testable, safe HTML.
- Start-from **templates** (seed `blocks`): *Black Friday, Jul/Nyår, Semester, Mörkerinbrott,
  Nyhet/produktlansering*.
- **Discount integration**: create/attach a `discount_codes` row (with validity dates) from the campaign;
  the discount block renders the code; attribution later matches redemptions.
- **Preview** desktop/mobile (iframe at 600px / 360px), **send test to me**, **schedule** (date/time in
  Europe/Stockholm) or **send now**.

### Sending pipeline (`lib/marketing/send.ts`)
- Resolve recipients → snapshot into `campaign_recipients` (status `queued`).
- Render per-recipient HTML with a unique unsubscribe token + `List-Unsubscribe` header + UTM-tagged
  links (`utm_source=email&utm_campaign=<slug>`).
- Send in **batches** via `getEmailProvider()` respecting Resend rate limits (chunk + small delay;
  mark each recipient `sent` with `message_id`). Idempotent/resumable (skip already-sent).
- **Dev mode** (no `RESEND_API_KEY`): log each, mark the campaign in the log as "dev — ej skickat"
  (same convention as the E-post section).
- **Scheduling**: a cron-protected route `/api/cron/campaigns` (shared-secret) picks up due
  `scheduled` campaigns and sends them. Requires an external scheduler (see Open questions) — "send now"
  works without it.

### Stats & attribution (`/admin/kampanjer/[id]`)
- Per campaign: **skickat, levererat, öppnat, klickat, avprenumererat, studsat** (from
  `campaign_recipients` + Resend webhook `/api/webhooks/resend`).
- **Orders/revenue attributed**: via UTM landing (store `utm_campaign` on the order at checkout) **and**
  the attached discount code's redemptions → sum order revenue. Shown as "X ordrar · Y kr".

---

## 4. Kampanjkalender + notifikationer

- **Occasion engine** (`lib/marketing/occasions.ts`, pure + tested): computes each occasion's date for a
  given year, incl. **moving dates**:
  - Black Friday (4th Fri after US Thanksgiving = day after 4th Thu of Nov), Cyber Monday (following Mon),
    Jul (24–25 Dec), Mellandagsrea (26 Dec), Nyår (31 Dec/1 Jan), Alla hjärtans dag (14 Feb),
    Påsk (computus → Easter Sun), Valborg (30 Apr), Mors dag (last Sun May, SE), Midsommar (Sat 20–26 Jun),
    Semesterstart/inbrottsrisk (~late Jun), Fars dag (2nd Sun Nov, SE), Tidsomställning höst/Mörkerinbrott
    (last Sun Oct), Halloween (31 Oct), Skolstart (~mid Aug).
- `occasions` table (editable): `key`, `name`, `rule` (builtin id), `remind_days default 30`,
  `enabled`, `template_key`, optional `fixed_date` override. Admin can **add/edit/disable**.
- **Calendar view** (`/admin/kampanjer/kalender`): upcoming occasions for the year with dates and a
  "skapa kampanj" button that creates a **draft campaign from the occasion's template**.
- **Reminders → notifications**: an occasion whose date is within `remind_days` surfaces as a
  notification. Delivered in two places:
  - **Bell** (topbar) — populate the currently-static bell with a `getNotifications()` feed
    (occasion reminders now; extensible later). Dismissible (`notification_dismissals`).
  - **Översikt** — a banner card: *"Black Friday om 30 dagar – skapa kampanj"* with the create-draft
    button.

---

## 5. Quality & cross-cutting

- Admin design system + Swedish UI throughout; place **Kampanjer** directly under **Kunder** in the
  sidebar (same first group), with child pages (Kampanjer, Prenumeranter, Kalender) via tabs.
- **Roles**: owner/admin can create, schedule and **send**; support may view + draft but **not send**;
  production has no access. Enforced server-side on every action.
- **Audit**: every send, schedule, unsubscribe-by-admin, import, soft-opt-in toggle, and
  discount-from-campaign logged in **Granskningslogg** (new action labels added to `auditLog.ts`).
- **Tests**: unit tests for consent state transitions, the segment predicate engine, unsubscribe/
  suppression exclusion, the occasion date computer (fixed + moving dates across a few years), and the
  HTML renderer (blocks → expected markup, unsubscribe link present).
- **Real sending requires Resend configured** (verified domain for `info@sakerhetab.se`, SPF/DKIM, and
  the webhook secret). In dev, everything logs instead of sends — fully usable for building/testing.

---

## Proposed build order (checkpoints — approve, then I build one at a time)

- **A. Consent foundation** — migration `0015`; consent model + events; checkbox at checkout/account/
  consultation; footer newsletter + double opt-in; unsubscribe route + `List-Unsubscribe`; suppression;
  **Prenumeranter** list (no segments yet). *Makes consent capture lawful and visible.*
- **B. Segments + import/export** — segment engine + saved/preset segments; CSV import (consent-gated) +
  export.
- **C. Campaign builder + sending** — campaigns model; block builder + branded templates; preview/test;
  recipient count; batch send (dev-log) + "send now"; discount attach.
- **D. Scheduling + stats + attribution** — cron route; Resend webhook; open/click/bounce; UTM + discount
  revenue attribution.
- **E. Kampanjkalender + notifikationer** — occasion engine + table; calendar; bell + Översikt reminders;
  create-draft-from-template.

---

## Open questions / needs your input before building

1. **Scheduler**: scheduled sends need something to call `/api/cron/campaigns` on time. Options —
   Netlify Scheduled Functions, Supabase `pg_cron` + `pg_net`, or an external cron. Which host/approach?
   (Everything else, incl. "send now", works without it.)
2. **Soft opt-in policy**: confirm the legal basis you want to claim, and whether to offer a **reviewed
   bulk** soft-opt-in for pre-existing customers or keep it strictly per-contact. Default stays **off**.
3. **Occasion list**: confirm the 16 occasions above (add/remove any), and the default reminder lead
   time (proposed **30 days**).
4. **Sender & Resend**: confirm `info@sakerhetab.se` as sender and that you'll verify the domain in
   Resend (needed for real sends, `List-Unsubscribe`, and webhooks). Building proceeds in dev-log mode
   regardless.
5. **Consent text wording**: confirm the exact Swedish consent sentence (I'll version it) and whether
   the footer signup needs a privacy-policy link inline.
6. **Attribution window**: how many days after a click/discount counts as campaign-attributed revenue
   (proposed 30 days)?

---

Nothing here changes existing transactional e-mail, pricing, or the payment/order flow. Approve the plan
(and the open questions) and I'll start with **Checkpoint A**.
