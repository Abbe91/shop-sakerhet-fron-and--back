#!/usr/bin/env node
/**
 * Generate doc/file/info.pdf — a status & roadmap report for the Säkerhetab admin.
 *   node scripts/make-info-pdf.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const RED = rgb(0.757, 0.071, 0.122);
const INK = rgb(0.13, 0.15, 0.2);
const MUTE = rgb(0.42, 0.45, 0.52);
const LIGHT = rgb(0.6, 0.62, 0.68);

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);

const W = 595.28, H = 841.89, L = 56, R = 56;
const MAXW = W - L - R;
let page = doc.addPage([W, H]);
let y = H - 64;

function newPage() { page = doc.addPage([W, H]); y = H - 64; }
function space(h) { if (y - h < 64) newPage(); }
function wrap(text, f, size) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (f.widthOfTextAtSize(test, size) > MAXW - 0) { if (line) lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function draw(text, { f = font, size = 10.5, color = INK, x = L, gap = 3, lh = 1.38 } = {}) {
  for (const ln of wrap(text, f, size)) {
    space(size * lh);
    page.drawText(ln, { x, y, size, font: f, color });
    y -= size * lh;
  }
  y -= gap;
}
function h1(text) { space(30); y -= 8; page.drawText(text, { x: L, y, size: 16, font: bold, color: RED }); y -= 22; page.drawLine({ start: { x: L, y: y + 6 }, end: { x: W - R, y: y + 6 }, thickness: 0.6, color: rgb(0.85, 0.86, 0.9) }); y -= 6; }
function h2(text) { space(22); y -= 4; page.drawText(text, { x: L, y, size: 12, font: bold, color: INK }); y -= 16; }
function bullet(label, text) {
  space(14);
  page.drawText('-', { x: L, y, size: 10.5, font: bold, color: RED });
  const indent = L + 12;
  const first = label ? `${label}: ${text}` : text;
  const lines = wrap(first, font, 10.5);
  // draw label bold inline is complex; keep simple: bold label on first line if short
  if (label) {
    page.drawText(`${label}:`, { x: indent, y, size: 10.5, font: bold, color: INK });
    const lw = bold.widthOfTextAtSize(`${label}: `, 10.5);
    const rest = wrap(text, font, 10.5 - 0);
    // put first chunk after label
    let firstLineWords = [];
    let used = lw;
    const words = String(text).split(/\s+/);
    let i = 0;
    for (; i < words.length; i++) { const wdt = font.widthOfTextAtSize((firstLineWords.length ? ' ' : '') + words[i], 10.5); if (used + wdt > MAXW) break; firstLineWords.push(words[i]); used += wdt; }
    page.drawText(firstLineWords.join(' '), { x: indent + lw, y, size: 10.5, font, color: INK });
    y -= 10.5 * 1.4;
    const remaining = words.slice(i).join(' ');
    if (remaining) for (const ln of wrap(remaining, font, 10.5)) { space(14); page.drawText(ln, { x: indent, y, size: 10.5, font, color: INK }); y -= 10.5 * 1.4; }
  } else {
    for (let k = 0; k < lines.length; k++) { if (k) space(14); page.drawText(lines[k], { x: indent, y, size: 10.5, font, color: INK }); y -= 10.5 * 1.4; }
  }
  y -= 2;
}

// ---- Cover ----
page.drawText('Säkerhetab', { x: L, y, size: 13, font: bold, color: RED }); y -= 30;
page.drawText('Admin Dashboard', { x: L, y, size: 28, font: bold, color: INK }); y -= 30;
page.drawText('Status & Roadmap', { x: L, y, size: 20, font, color: MUTE }); y -= 28;
page.drawText('Vad vi har byggt, vad vi bör göra härnäst, och varför det gör butiken bättre.', { x: L, y, size: 11, font, color: MUTE }); y -= 18;
page.drawText(`Genererad ${new Date().toISOString().slice(0, 10)}`, { x: L, y, size: 9, font, color: LIGHT }); y -= 10;

// ---- 1. What we built ----
h1('1. Vad vi har byggt i admin');
draw('Admin-panelen (/admin) är nu en komplett, rollbaserad driftpanel på svenska med mörkt marinblått tema, revisionslogg och tester. Nedan en översikt av varje del.', { color: MUTE });

h2('Dashboard och sektioner');
bullet('Översikt', 'Nyckeltal (försäljning denna månad, ordrar att hantera, nya rådgivningar, i produktion), senaste aktivitet, snabbstatistik och mest sålda modeller.');
bullet('Ordrar', 'Lista med status, betalstatus och betalsätt + orderdetalj med konfiguration, historik, dokument och åtgärder (statusbyten, markera betald, återbetala).');
bullet('Produktion', 'Produktionstavla i fyra kolumner med deadlines (ledtid från Inställningar) och CSV-export till tillverkaren.');
bullet('Rådgivning & offerter', 'Hantering av rådgivningar och offerter: prissättning, bekräftelselänk, skicka offert, betalningsförfrågan och konvertering till order.');
bullet('Kunder (CRM)', 'Kundkort med enhetlig tidslinje (ordrar, offerter, loggade samtal/möten och e-post). Logga aktivitet och skicka e-post direkt till kunden.');
bullet('Modeller & priser', 'Priseditor för marginal, moms, stålpris per tjocklek och tillägg - med prishistorik och en liveprissimulator.');
bullet('Fakturor & betalningar', 'Varje order får ett numrerat dokument (kvitto/faktura). Alla dokument i en tabell med filter, status, PDF och Stripe-länk; betalningsflik; CSV + SIE4-export.');
bullet('Frakt & rabatter', 'Redigerbara fraktregler (vikt/postnummer/storlek, pris) och rabattkoder (procent/fast, omfattning, giltighet, gräns).');
bullet('Innehåll & media', 'Mediabibliotek: ladda upp bilder/PDF, alt-text, kopiera URL, ta bort.');
bullet('E-post', 'Svenska e-postmallar med förhandsvisning och testutskick, samt en utskickslogg för alla skickade mejl.');
bullet('Inställningar', 'Företagsuppgifter (org.nr, bankgiro, garanti, ledtid) och monteringsområde/pris.');
bullet('Användare & roller', 'Lägg till administratörer, byt roll, aktivera/inaktivera och ta bort - med skydd mot utelåsning.');
bullet('Granskningslogg', 'Full revisionslogg över vem som ändrade vad och när, med före -> efter i kronor och läsbara etiketter.');

h2('Genomgående kvaliteter');
bullet('Roller', 'Ägare/Administratör ser allt, Produktion ser endast produktion (inga priser eller kunduppgifter), Support läser mestadels.');
bullet('Säkerhet', 'Serverstyrd behörighet och validering (Zod) på varje åtgärd; priser och betalningar bekräftas aldrig från klienten.');
bullet('Spårbarhet', 'Alla känsliga ändringar loggas i Granskningsloggen.');
bullet('Kvalitet', '128 enhetstester plus databastester; typecheck, lint och bygge är grönt.');

// ---- 2. Billing highlight ----
h1('2. Senaste förbättringen: Fakturor & betalningar');
draw('Tidigare gick det inte att se vem som betalat och hur. Nu:', { color: MUTE });
bullet('Automatiska dokument', 'Varje order får ett dokument vid beställning - kvitto för privat, faktura (30 dagar, förfallodatum, OCR, bankgiro) för företag.');
bullet('Löpnummer utan luckor', 'Dokumenten numreras i en sammanhängande serie (krav för bokföring).');
bullet('Full betalningsbild', 'Betalsätt (Kort/Klarna/Swish/Bankgiro/Faktura), status (Obetald/Betald/Förfallen/Återbetald), betaldatum, avgift och länk till Stripe.');
bullet('Verktyg', 'Markera som betald (sätt, datum, notering), synka mot Stripe per rad eller alla väntande, återbetalning, samt CSV- och SIE4-export för en period.');
bullet('Resultat', 'Dina befintliga testordrar är nu backfyllda med dokument och synkade - de betalda Klarna-/kortordrarna visas som Betald.');

// ---- 3. What we should do next ----
h1('3. Vad vi bör göra härnäst (och varför)');
bullet('Integrationer-vyn', 'Visa Stripe-webhookar med status och möjlighet att spela upp dem igen. Varför: snabbare felsökning när en betalning fastnar - utan att gräva i Stripe.');
bullet('Modeller & produkter', 'Redigera modellnamn, beskrivningar, bilder och min/max-mått i admin. Varför: ändra sortiment och texter utan utvecklare eller ny driftsättning.');
bullet('Innehållssidor', 'Editor för FAQ, köpvillkor och juridiska sidor (content_pages finns redan). Varför: juridik och hjälptexter kan hållas aktuella av er själva.');
bullet('Butik <-> Inställningar', 'Låt butikens sidfot/sidor läsa företagsuppgifter från databasen i stället för statiska värden. Varför: en enda sanningskälla - ändra telefon/bankgiro på ett ställe.');
bullet('SIE4-konton i Inställningar', 'Gör bokföringskontona (idag BAS-standard) redigerbara. Varför: exporten matchar er revisors kontoplan exakt.');
bullet('Säker inloggning', 'Tvåfaktor (2FA) och automatisk utloggning för admin. Varför: skyddar kunddata och ekonomi om ett lösenord läcker.');
bullet('Skarp e-post', 'Aktivera Resend (riktig avsändare, SPF/DKIM). Varför: order- och betalningsmejl når kunderna på riktigt, inte bara i dev-loggen.');
bullet('Analys & konvertering', 'Mät besök -> konfigurator -> köp. Varför: dashboardens konverteringssiffror blir verkliga och visar var kunder faller ifrån.');
bullet('Skarp betalningstest', 'Kör kort + Klarna end-to-end med live-webhook (stripe listen + riktig whsec). Varför: bekräftar att nya ordrar blir betalda helt automatiskt.');
bullet('Skala & polish', 'Sidindelning på stora tabeller, tangentbord/surfplatta-finputs och ljust tema fullt ut. Varför: panelen förblir snabb och behaglig när datamängden växer.');

// ---- 4. Known limitations ----
h1('4. Kända begränsningar / teknisk skuld');
bullet('Ljust tema', 'Fungerar men är inte helt finputsat på alla sidor (mörkt marinblått är det designade läget).');
bullet('Butikens sidfot', 'Läser fortfarande statiska standardvärden tills DB-synk byggs (se punkt 3).');
bullet('Oanvänd kod', 'Gamla "Skapa faktura"-knappen ersatt av automatiska dokument; hjälparen finns kvar men används inte.');
bullet('Miljö', 'Node 20 ger en varning (Supabase rekommenderar 22) - påverkar inte bygget, men bör uppgraderas vid driftsättning.');

draw(' ');
draw('Sammanfattning: panelen täcker nu hela den dagliga driften (ordrar, produktion, kunder, priser, fakturor, frakt, innehåll, e-post, användare och revision). Nästa steg handlar mest om att koppla på skarpa integrationer (e-post, analys, betalningstest) och att ge er själva kontroll över innehåll och inställningar.', { color: MUTE });

mkdirSync('doc/file', { recursive: true });
writeFileSync('doc/file/info.pdf', await doc.save());
console.log('Skrev doc/file/info.pdf');
