# Lanseringschecklista — Säkerhetab shop

**Status: 26 av 53 klara**
**Senast uppdaterad: 2026-12-01**

Enda sanningskällan för vad som är kvar före och efter lansering. Detaljer finns i
[docs/DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md), [docs/CAMPAIGNS-PLAN.md](docs/CAMPAIGNS-PLAN.md) och
[docs/PLAN.md](docs/PLAN.md) — den här filen länkar dit istället för att upprepa.

Roller: **Abbe** (ägare/drift) · **Peter** (priser/affär) · **Claude Code** (kod) · **Revisor** (bokföring).
**(väntar på AB)** = kräver att aktiebolaget är registrerat.

Produkter: **A, B, C, E, F** = direktköp i shoppen · **K, S** = offert/huvudsajt · **Modell D borttagen**.
Betalning: **Stripe (kort + Klarna)** byggt och verifierat i **testläge**.

---

## 1. 🔴 Måste göras före lansering

- [ ] **Netlify: miljövariabler + deploy** — _Abbe_ — sätt `SITE_URL=https://shop.sakerhetab.se` och `CRON_SECRET`; ta bort `SUPABASE_ACCESS_TOKEN` (används bara av lokala migrationsskript) och `SUPABASE_DB_PASSWORD` (oanvänd) om de ligger i Netlify; deploya om. Se [DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md) §2.
- [ ] **Återkalla SUPABASE_ACCESS_TOKEN** — _Abbe_ — återkalla den breda personliga token i Supabase → Account → Access Tokens och ta bort raden ur `.env.local` (behövs ej i drift).
- [ ] **Supabase Auth: URL-konfiguration** — _Abbe_ — Supabase → Auth → URL Configuration: Site URL + Redirect URLs → `https://shop.sakerhetab.se`. Verifiera att magic-link-inloggningen fungerar på domänen.
- [ ] **Stripe-webhook på domänen + riktig testbetalning** — _Abbe_ — lägg webhook `https://shop.sakerhetab.se/api/webhooks/stripe`, lägg dess `whsec_` i Netlify (`STRIPE_WEBHOOK_SECRET`). Testa **kort 4242 + Klarna** → order betald → i produktion, betalningsrad pending→succeeded. Se [DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md) §5.
- [ ] **Resend: skarp e-post** — _Abbe_ — verifiera domänen `sakerhetab.se` i Resend. Lägg **DKIM** och **slå ihop Resends `include` i den BEFINTLIGA SPF-posten (endast en SPF-post per domän)** i Netlify → Domains → DNS. Sätt `RESEND_API_KEY`, `EMAIL_FROM`, webhook `/api/webhooks/resend` (`RESEND_WEBHOOK_SECRET`). Utan detta loggas mejl bara.
- [ ] **Supabase Auth: eget SMTP via Resend** — _Abbe_ — peka Supabase Auth → SMTP till Resend och gör inloggnings-/magiclänk-mallarna svenska med avsändare `info@sakerhetab.se` (default-mejlet har hård rate-limit och fel avsändare).
- [ ] **Priser bekräftade med Peter** — _Peter_ — bekräfta stålpris för **4 / 10 / 12 mm** (platshållare idag) och **alla tilläggspriser**. Redigeras i admin → Modeller & priser.
- [ ] **Juridiska sidor skrivna + granskade** — _Abbe + Revisor/jurist_ — köpvillkor (inkl. **ingen ångerrätt för måttbeställt**, Distansavtalslagen 2:11 §3), integritetspolicy och cookies är utkast idag.
- [ ] **Rensa test-/demodata** — _Claude Code_ — ta bort alla testordrar, -kontakter, -kampanjer, webhook-events och dokument; nollställ löpnummer innan lansering.
- [ ] **Företagsuppgifter i Inställningar** — _Abbe_ **(väntar på AB)** — org.nr, juridiskt namn och bankgiro i admin → Inställningar (används på kvitton/fakturor).
- [ ] **Skarpt Stripe-konto i AB:s namn** — _Abbe_ **(väntar på AB)** — byt testläge mot live: live-nycklar (`sk_live_`/`pk_live_`) + en live-webhook. Inga kodändringar behövs.
- [ ] **Slutlig end-to-end-test av alla flöden** — _Abbe_ — köp (kort/Klarna), "Osäker?"/rådgivning, återbetalning och en kampanj (testutskick + skicka) — skarpt på domänen.

## 2. 🟡 Bör göras före lansering

- [ ] **Swish saknas i Stripe-kontot** — _Abbe_ — utred landskonto / begär access för Swish i Stripe (kräver svenskt företag + aktivering).
- [ ] **Branded HTML-e-postmallar** — _Claude Code_ — order-/betalningsmejlen är ren text; bygg HTML-mallar med logga, ordersammanfattning och kontaktinfo (återanvänd kampanj-renderaren).
- [ ] **Frakt: riktiga fraktregler** — _Abbe + Claude Code_ — hämta offerter (PostNord, Schenker, DHL, Bring) och lägg in riktiga regler i admin → Frakt & rabatter; **ta bort dubblett-reglerna "Standard – upp till 30 kg"**; säkerställ vikt uträknad från konfigurationen; tillåt flera postnummerprefix per regel.
- [ ] **Innehåll & media** — _Claude Code_ — koppla mediabiblioteket till modeller/startsida/e-post och bygg **Textsidor-editor** (content_pages: FAQ/juridik).
- [ ] **Rådgivning: telefonkunder** — _Claude Code_ — knapp "Ny rådgivning/offert" i admin för kunder som ringer in; kunna kopiera bekräftelse-/betallänk.
- [ ] **Huvudsajt → shop** — _Abbe_ (huvudsajtens repo) — ändra "Begär offert" till "Köp nu" som länkar till shoppen för A/B/C/E/F; synka modellkoder/tjocklek mellan sajterna.
- [ ] **Slå ihop/pusha Next 13.5.11-säkerhetsbranchar** — _Abbe_ — patchen är gjord i bägge repos men branscherna är inte mergade/pushade. Granska och merga.
- [ ] **Node 22 på Netlify** — _Abbe_ — höj `NODE_VERSION` till 22 i `netlify.toml` (Supabase rekommenderar ≥22); verifiera grönt bygge.
- [ ] **Sidfot/texter från DB** — _Claude Code_ **(väntar på AB)** — butikens sidfot läser statiska värden; koppla den till `settings` så en ändring i admin räcker.

## 3. 🟢 Efter lansering / förbättringar

- [ ] **Analys + cookie-samtycke** — _Claude Code_ — mät besök→konfigurator→köp (GA4/Meta) bakom en cookie-samtyckesbanner.
- [ ] **Admin 2FA + session-timeout** — _Claude Code_ — tvåfaktor och automatisk utloggning för admin-inloggning.
- [ ] **Riktiga fraktleverantörer** — _Claude Code_ — API-integration PostNord/Schenker/DHL/Bring/Budbee utöver table_rate. _(Fas 7)_
- [ ] **Bokföringsintegration** — _Claude Code_ — Fortnox/Visma utöver CSV/SIE4. _(Fas 7)_
- [ ] **SIE4-konton bekräftade** — _Revisor_ **(väntar på AB)** — SIE4 använder BAS-standardkonton (1930/1510/3001/2611); revisor bekräftar kontoplan, gör dem till inställning.
- [ ] **Bort från Next 13 / Node-uppgradering** — _Claude Code_ — på sikt flytta shop + huvudsajt av Next 13 tillsammans.

## 4. ✅ Klart

- [x] **Produkter & konfigurator** — _2026-11-25_ — modeller A/B/C/E/F (direktköp) + K/S (offert), Modell D borttagen; 8-stegs konfigurator med live-pris och SVG-preview.
- [x] **Betalning: Stripe (kort + Klarna), testläge** — _2026-11-25_ — hosted Checkout, order betald endast via signerad webhook; B2B faktura-i-kassan.
- [x] **Order & kassa** — _2026-11-25_ — serverstyrd prissättning, state machine, kvitto-PDF, kontosidor (magic-link).
- [x] **Rabattkod i kassan** — _2026-11-26, commit 65929a2_ — serverstyrd validering + attribuering.
- [x] **Admin: Översikt** — _2026-11-26_ — nyckeltal, aktivitet, snabbstatistik, mest sålda modeller.
- [x] **Admin: Ordrar + Produktion** — _2026-11-25/26_ — orderlista/detalj, statusflöde, produktionstavla + CSV.
- [x] **Admin: Rådgivning & offerter** — _2026-11-25_ — prissätta, skicka, konvertera till order.
- [x] **Admin: Kunder + CRM** — _2026-11-26, commit 3c6cf11_ — tidslinje, logga aktivitet, skicka e-post.
- [x] **Admin: Modeller & priser** — _2026-11-25_ — priseditor, prishistorik, prissimulator.
- [x] **Admin: Fakturor & betalningar** — _2026-11-27, commit 1514231_ — automatiska dokument (kvitto/faktura), luckfri numrering, OCR, betalsätt/status, CSV + **SIE4**.
- [x] **Admin: Frakt & rabatter** — _2026-11-26, commit dab6d12_ — fraktregler + rabattkoder.
- [x] **Admin: Innehåll & media** — _2026-11-26, commit 3c6cf11_ — mediabibliotek (upload/alt/URL/delete).
- [x] **Admin: E-post** — _2026-11-26, commit 3c6cf11_ — svenska mallar med förhandsvisning + testutskick + utskickslogg.
- [x] **Admin: Inställningar** — _2026-11-26, commit 040af1d_ — företagsuppgifter + montering.
- [x] **Admin: Användare & roller** — _2026-11-26, commit bc89409_ — admins, roller, utelåsningsskydd.
- [x] **Admin: Granskningslogg** — _2026-11-26/27, commit 4dcf3e7_ — + **före→efter i kr**, **UTF-8-filnamn**, dev-läge e-post (commit 894712f).
- [x] **Admin: Integrationer** — _2026-11-30, commit b524a61_ — webhook-logg (Stripe/Resend) + replay.
- [x] **Navy-design + roller + revisionslogg + tester** — _2026-11-26..30_ — genomgående i hela admin.
- [x] **Kampanjer-modul (A–E)** — _2026-11-27..30, commit d2abc6f_ — GDPR-samtycke, prenumeranter, segment, kampanjbyggare + utskick (Resend/dev-log), schemaläggning/stats/attribution, **kampanjkalender + notiser**.
- [x] **Startsida-hero + Om oss + FAQ** — _2026-11-30, commit 0d5c1ac_ — riktiga sidor + hero-bild + FAQ-schema.
- [x] **Next.js 13.5.11 säkerhetspatch** — _2026-11-24_ — bygge grönt (branscher ej mergade – se 🟡).
- [x] **Projektet pushat till GitHub** — _2026-11-30_ — `Abbe91/shop-sakerhet-fron-and--back`; inga hemligheter i repot.
- [x] **Netlify-config + schemalagd cron** — _2026-12-01, commit 2af788d_ — `netlify.toml` + `netlify/functions/campaign-cron.mjs` (kör var 5:e min när `CRON_SECRET` är satt).
- [x] **shop.sakerhetab.se kopplad** — _2026-12-01_ — domänen pekar på Netlify (Netlify DNS).
- [x] **Databas live + migrerad** — _2026-11-24.._ — Supabase-projekt `yckdcxmdkkuxqgoewkuv`, RLS på varje tabell, migrationer 0001–0019 applicerade.
- [x] **Samtyckesgrund (GDPR)** — _2026-11-27_ — samtycke i kassa/konto/rådgivning + dubbel opt-in sidfot, avprenumerera, suppression.
