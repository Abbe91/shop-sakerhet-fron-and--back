import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { company } from '@/lib/config/company';

export const metadata: Metadata = {
  title: 'Vanliga frågor',
  description: 'Svar på vanliga frågor om måttbeställda fönstergaller: pris, leveranstid, ritningsgodkännande, betalning, garanti och montering.',
};

const FAQS: { q: string; a: string }[] = [
  { q: 'Vad är ett måttbeställt fönstergaller?', a: 'Ett fönstergaller i stål som tillverkas efter dina exakta mått. Det ger ett tydligt och robust inbrottsskydd för fönster, källarfönster, entréer och lokaler – utan att du behöver anpassa dig efter standardstorlekar.' },
  { q: 'Hur beställer jag?', a: 'Du konfigurerar modell, mått och tillval i konfiguratorn och ser priset direkt. Lägg gallret i varukorgen och betala. Vi tar fram en produktionsritning som du godkänner innan tillverkning startar.' },
  { q: 'Vad kostar ett galler?', a: 'Priset beräknas automatiskt i konfiguratorn utifrån mått, godstjocklek och de tillval du gör. Alla priser visas inklusive moms, och frakt beräknas vid kassan utifrån din leveransadress.' },
  { q: 'Hur lång är leveranstiden?', a: `Normalt cirka ${company.deliveryWeeks} veckor efter att betalningen registrerats och eventuell ritning godkänts. Tillverkningen sker måttanpassat, så tiden kan variera något beroende på utformning.` },
  { q: 'Kan jag få hjälp att mäta rätt?', a: 'Ja. Är du osäker på måtten väljer du "Osäker?" i konfiguratorn, så kontaktar vi dig och går igenom fönster, vägg och mått innan du beställer. Du kan även bifoga ett foto.' },
  { q: 'Gäller ångerrätt?', a: 'Nej. Måttbeställda galler är specialtillverkade efter dina uppgifter och omfattas därför inte av 14 dagars ångerrätt (Distansavtalslagen 2 kap. 11 § p.3). Du bekräftar detta i kassan, och vi hjälper dig gärna att mäta rätt först.' },
  { q: 'Vilken garanti lämnar ni?', a: `Vi lämnar ${company.warrantyYears} års garanti på gallret.` },
  { q: 'Levererar ni i hela Sverige?', a: `Ja, vi levererar i ${company.deliveryArea.toLowerCase()}. Frakten beräknas utifrån gallrets storlek och vikt samt din leveransadress.` },
  { q: 'Erbjuder ni montering?', a: `I ${company.installationArea} kan vi erbjuda montering – det väljs i kassan när leveransadressen ligger inom området. I övriga landet levererar vi färdiga galler som du monterar själv eller med egen hantverkare.` },
  { q: 'Hur betalar jag?', a: 'Privatpersoner betalar säkert med kort, Swish eller Klarna. Företagskunder kan efter överenskommelse betala mot faktura med 30 dagars betalningsvillkor.' },
  { q: 'Vilka modeller finns?', a: 'Modell A, B, C, E och F kan konfigureras och beställas direkt online. För modell K och S tar vi fram en offert – skicka in dina uppgifter så återkommer vi.' },
  { q: 'Kan gallren vara öppningsbara?', a: 'Ja, flera modeller kan göras öppningsbara med gångjärn och lås, till exempel för utrymningsvägar. Du väljer funktion, gångjärnssida och lås i konfiguratorn.' },
];

export default function FaqPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="pt-28 pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary" />
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">Vanliga frågor</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4">Frågor &amp; svar</h1>
        <p className="text-lg text-muted-foreground leading-relaxed mb-10">
          Det vanligaste om måttbeställda fönstergaller – från pris och leverans till ritning, betalning och garanti.
        </p>

        <div className="space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-xl border border-border bg-card overflow-hidden">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none px-5 py-4 text-white font-medium hover:bg-white/[0.03]">
                <span>{f.q}</span>
                <Plus className="w-5 h-5 text-primary shrink-0 transition-transform group-open:rotate-45" />
              </summary>
              <div className="px-5 pb-5 -mt-1 text-sm text-muted-foreground leading-relaxed">{f.a}</div>
            </details>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-border bg-card/60 p-8 text-center">
          <h2 className="text-xl md:text-2xl font-black text-white mb-2">Hittar du inte svaret?</h2>
          <p className="text-muted-foreground mb-6">Hör av dig så hjälper vi dig – eller börja direkt i konfiguratorn.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild size="lg"><Link href="/konfigurator">Konfigurera ditt galler <ArrowRight className="w-4 h-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/kontakt">Kontakta oss</Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
