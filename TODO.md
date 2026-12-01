# Lanseringschecklista — Säkerhetab shop

**Status: 9 av 34 klara**
**Senast uppdaterad: 2026-12-01**

Enda sanningskällan för vad som är kvar före och efter lansering. Detaljerade instruktioner finns i
[docs/DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md), [docs/TODO.md](docs/TODO.md) och
[docs/CAMPAIGNS-PLAN.md](docs/CAMPAIGNS-PLAN.md) — den här filen länkar dit istället för att upprepa.

Roller: **Abbe** (ägare/drift) · **Peter** (priser/affär) · **Claude Code** (kod) · **Revisor** (bokföring).
Markeringen **(väntar på AB)** = kräver att aktiebolaget är registrerat.

---

## 1. 🔴 Måste göras före lansering

- [ ] **Netlify: miljövariabler + deploy** — _Abbe_ — sätt `SITE_URL=https://shop.sakerhetab.se` och `CRON_SECRET`, deploya om, verifiera att **shop.sakerhetab.se** laddar och att admin-inloggningen funkar. Se [DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md) §2–4.
- [ ] **Återkalla SUPABASE_ACCESS_TOKEN** — _Abbe_ — den breda personliga token används bara av lokala `scripts/apply-db`-verktyg, inte i drift. Återkalla i Supabase → Account → Access Tokens och ta bort raden ur `.env.local`.
- [ ] **Stripe-webhook på domänen + testbetalning** — _Abbe_ — lägg till webhook `https://shop.sakerhetab.se/api/webhooks/stripe`, lägg `whsec_` i `STRIPE_WEBHOOK_SECRET`. Testa **kort 4242 + Klarna** → order blir betald → i produktion, betalningsrad pending→succeeded. Se [DEPLOY-NETLIFY.md](docs/DEPLOY-NETLIFY.md) §5.
- [ ] **Resend: skarp e-post** — _Abbe_ — verifiera domänen `sakerhetab.se` i Resend. **SPF: slå ihop Resends `include` i den befintliga SPF-posten (en enda SPF-post per domän — skapa inte en andra).** Lägg till DKIM-posterna. Sätt `RESEND_API_KEY` + `EMAIL_FROM` + webhook `/api/webhooks/resend` (`RESEND_WEBHOOK_SECRET`). DNS redigeras i **Netlify → Domains → DNS**. Utan detta loggas mejl bara (dev-läge).
- [ ] **Supabase Auth: eget SMTP via Resend** — _Abbe_ — Supabase default-mejl har hård rate-limit och fel avsändare. Peka Auth → SMTP till Resend och gör inloggnings-/magiclänk-mallarna svenska med avsändare `info@sakerhetab.se`.
- [ ] **Juridiska sidor granskade** — _Abbe + Revisor/jurist_ — köpvillkor (inkl. **ingen ångerrätt för måttbeställt**, Distansavtalslagen 2:11 §3), integritetspolicy och cookies är utkast idag. Måste skrivas färdigt och granskas.
- [ ] **Priser bekräftade med Peter** — _Peter_ — 4 mm stålpris (nu platshållare 832 kr/m²) och alla tillägg (lackering, galvning, lås, gångjärn m.fl.) måste bekräftas. Redigeras i admin → Modeller & priser. Se [docs/TODO.md](docs/TODO.md).
- [ ] **Rensa test-/demodata** — _Claude Code_ — ta bort alla testordrar, testkontakter, testkampanjer, webhook-events och dokument innan lansering (skript som rensar och nollställer löpnummer).
- [ ] **AB registrerat → företagsuppgifter** — _Abbe_ **(väntar på AB)** — när AB:t finns: fyll i org.nr, juridiskt namn och bankgiro i admin → Inställningar; dessa används på kvitton/fakturor och (när sidfots-synken är klar) i sidfoten.
- [ ] **Skarpt Stripe-konto i AB:s namn** — _Abbe_ **(väntar på AB)** — byt test-läge mot live: live-nycklar (`sk_live_`/`pk_live_`) och en live-webhook. Inga kodändringar behövs.
- [ ] **Slutlig end-to-end-test av alla flöden** — _Abbe_ — köp (kort/Klarna), "Osäker?"/rådgivning, återbetalning, samt en kampanj (testutskick + skicka) — allt skarpt på domänen.

## 2. 🟡 Bör göras före lansering

- [ ] **Swish i Stripe** — _Abbe_ — Swish är inte tillgängligt i nuvarande Stripe-konto. Utred/aktivera (kräver svenskt företag + aktivering i Stripe Dashboard → betalmetoder).
- [ ] **Branded HTML-e-postmallar** — _Claude Code_ — order-/betalningsmejlen är ren text idag; bygg snygga HTML-mallar (återanvänd kampanj-renderaren/block).
- [ ] **Frakt: riktiga priser** — _Abbe + Peter_ — hämta offerter från fraktbolag och lägg in riktiga fraktregler i admin → Frakt & rabatter; **ta bort dubblettregler** och verifiera viktberäkningen (`lib/integrations/shipping/weight.ts`).
- [ ] **Huvudsajt → shop** — _Abbe_ (huvudsajtens repo) — ändra "Begär offert" till "Köp nu" som länkar till shoppen för A/B/C/E/F; ta bort **Modell D** på huvudsajten om den finns kvar.
- [ ] **Node 22 på Netlify** — _Abbe_ — höj `NODE_VERSION` till 22 i `netlify.toml` (Supabase rekommenderar ≥22); verifiera att bygget är grönt.
- [ ] **Sidfot/texter från DB** — _Claude Code_ — butikens sidfot läser fortfarande statiska standardvärden; koppla den (telefon, bankgiro m.m.) till `settings` så en ändring i admin räcker.

## 3. 🟢 Efter lansering / förbättringar

- [ ] **Textsidor-editor i admin** — _Claude Code_ — rich text/markdown + publicera för `content_pages` (FAQ/juridik). Idag hanterar /admin/content bara mediabiblioteket.
- [ ] **Modellbilder/produktfoton** — _Abbe + Claude Code_ — koppla riktiga produktfoton (via mediabiblioteket) till modellsidorna.
- [ ] **2FA + session-timeout för admin** — _Claude Code_ — tvåfaktor och automatisk utloggning för admin-inloggning.
- [ ] **Analys + cookie-samtycke** — _Claude Code_ — mät besök→konfigurator→köp (GA4/Meta) bakom en cookie-samtyckesbanner. Gör dashboardens konverteringssiffror verkliga.
- [ ] **SIE4-konton konfigurerbara** — _Revisor + Claude Code_ — SIE4-exporten använder BAS-standardkonton (1930/1510/3001/2611). Revisor bekräftar kontoplan; gör dem till en inställning.
- [ ] **Bokföringsintegration** — _Claude Code_ — Fortnox/Visma utöver CSV/SIE4. _(Fas 7)_
- [ ] **Riktiga fraktleverantörer** — _Claude Code_ — PostNord/Schenker/DHL/Bring/Budbee utöver table_rate. _(Fas 7)_
- [ ] **Bort från Next 13 / Node-uppgradering** — _Claude Code_ — på sikt flytta shop + huvudsajt av Next 13 tillsammans; följ Supabase Node ≥22.

## 4. ✅ Klart

- [x] **Hela admin-panelen (Fas 6)** — _2026-11-26..30_ — Översikt, Ordrar, Produktion, Rådgivning, Kunder/CRM, Priser, Fakturor, Frakt & rabatter, Media, E-post, Inställningar, Användare, Granskningslogg, Integrationer. Navy-design, roller, revisionslogg, tester.
- [x] **Kampanjer-modul (A–E)** — _2026-11-30, commit d2abc6f_ — GDPR-samtycke, prenumeranter, segment, kampanjbyggare + utskick (Resend/dev-log), schemaläggning/stats/attribution, kampanjkalender + notiser.
- [x] **Integrationer: webhook-logg + replay** — _2026-11-30, commit b524a61_ — Stripe/Resend-händelser med status, signatur och ombearbetning.
- [x] **Fakturor & betalningar (omarbetat)** — _2026-11-27, commit 1514231_ — automatiska dokument (kvitto/faktura), luckfri numrering, OCR, betalsätt/status, CSV + SIE4.
- [x] **Rabattkod i kassan** — _2026-11-26, commit 65929a2_ — serverstyrd validering + attribuering.
- [x] **Om oss, FAQ, startsidans hero** — _2026-11-30, commit 0d5c1ac_ — riktiga sidor + heltäckande hero-bild + FAQ-schema.
- [x] **Next.js 13.5.11 säkerhetspatch** — _2026-11-24_ — bägge repos patchade, bygge grönt.
- [x] **Projektet pushat till GitHub** — _2026-11-30_ — `Abbe91/shop-sakerhet-fron-and--back`, alla branches; inga hemligheter i repot (`.env*` ignorerat).
- [x] **Netlify-config + schemalagd cron** — _2026-12-01, commit 2af788d_ — `netlify.toml` + `netlify/functions/campaign-cron.mjs` (kör var 5:e minut när `CRON_SECRET` är satt).
