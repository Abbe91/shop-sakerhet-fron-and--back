import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Factory, MapPin, BadgeCheck, Ruler, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { company } from '@/lib/config/company';
import { phoneDisplay, phoneHref, email } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Om oss',
  description:
    'Säkerhetab tillverkar måttbeställda fönstergaller i stål. Dotterbolag till MSXTRA med erfarenhet sedan 1990, tillverkat i Sverige tillsammans med Börjessons Plåt.',
};

const facts = [
  { icon: BadgeCheck, label: 'Erfarenhet sedan', value: String(company.since) },
  { icon: ShieldCheck, label: 'Garanti', value: `${company.warrantyYears} år` },
  { icon: Factory, label: 'Tillverkning', value: 'Sverige' },
  { icon: MapPin, label: 'Leverans', value: company.deliveryArea },
];

const values = [
  { icon: Ruler, title: 'Måttbeställt – inte standard', text: 'Varje galler tillverkas efter dina exakta mått. Du konfigurerar modell, bredd, höjd och detaljer och får pris direkt.' },
  { icon: Factory, title: 'Svensk tillverkning', text: `Gallren tillverkas i stål i Sverige tillsammans med ${company.manufacturingPartner}. Robust kvalitet som håller.` },
  { icon: ShieldCheck, title: 'Trygghet i varje led', text: `Du godkänner en produktionsritning innan tillverkning, och vi lämnar ${company.warrantyYears} års garanti på gallret.` },
  { icon: Wrench, title: 'Montering i Göteborg', text: `I ${company.installationArea} kan vi även erbjuda montering. I övriga landet levererar vi färdiga galler att montera själv.` },
];

export default function OmOssPage() {
  return (
    <div className="pt-28 pb-20">
      {/* Intro */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary" />
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">Om {company.brandName}</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-6">Måttbeställda fönstergaller i stål – sedan {company.since}</h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          {company.brandName} tillverkar måttbeställda fönstergaller i stål för hem, bostadsrättsföreningar och företag. Vi är ett dotterbolag till {company.parentCompany} och har arbetat med inbrottsskydd sedan {company.since}. Varje galler görs efter kundens egna mått – ingen standard, ingen kompromiss.
        </p>
      </section>

      {/* Facts */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {facts.map((f) => (
            <div key={f.label} className="rounded-xl border border-border bg-card p-5 text-center">
              <f.icon className="w-6 h-6 text-primary mx-auto mb-3" />
              <div className="text-xl font-black text-white">{f.value}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wide mt-1">{f.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Story */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 space-y-5 text-muted-foreground leading-relaxed">
        <h2 className="text-2xl font-black text-white">Det här gör vi</h2>
        <p>
          Ett fönstergaller ska passa exakt och sitta säkert. Därför bygger vi inget på lager – vi tillverkar varje galler efter de mått och den utformning du anger. Du väljer modell och funktion, anger bredd och höjd, och ser priset direkt. Innan något tillverkas får du en produktionsritning att godkänna, så att du vet precis vad du beställer.
        </p>
        <p>
          Gallren tillverkas i stål i Sverige tillsammans med {company.manufacturingPartner}. Vi fokuserar på det vi är bra på: robusta, måttanpassade galler med tydligt skydd och lång livslängd. Som dotterbolag till {company.parentCompany} har vi lång erfarenhet av säkerhet och metallbearbetning.
        </p>
        <p>
          Måttbeställda galler är specialtillverkade och omfattas därför inte av 14 dagars ångerrätt (Distansavtalslagen 2 kap. 11 § p.3) – men vi lämnar {company.warrantyYears} års garanti och hjälper dig gärna att mäta rätt innan du beställer.
        </p>
      </section>

      {/* Values */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {values.map((v) => (
            <div key={v.title} className="rounded-xl border border-border bg-card p-6">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-primary/10 text-primary mb-4"><v.icon className="w-5 h-5" /></span>
              <h3 className="text-lg font-bold text-white mb-2">{v.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact / CTA */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="rounded-2xl border border-border bg-card/60 p-8 text-center">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-3">Redo att börja?</h2>
          <p className="text-muted-foreground mb-6">Konfigurera ditt galler och få pris direkt, eller hör av dig så hjälper vi dig.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild size="lg"><Link href="/konfigurator">Konfigurera ditt galler <ArrowRight className="w-4 h-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/kontakt">Kontakta oss</Link></Button>
          </div>
          <p className="text-sm text-muted-foreground mt-6">
            <a href={phoneHref} className="hover:text-white">{phoneDisplay}</a> · <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
          </p>
        </div>
      </section>
    </div>
  );
}
