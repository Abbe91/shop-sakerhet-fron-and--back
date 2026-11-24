import type { Metadata } from 'next';
import Link from 'next/link';
import { Ruler, SlidersHorizontal, FileCheck2, Truck, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getTranslations } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Så fungerar det',
  description: 'Mät, konfigurera, godkänn ritning och få leverans. Så beställer du måttbeställda fönstergaller – och så mäter du rätt.',
};

export default function SaFungerarDetPage() {
  const t = getTranslations('sv');
  const icons = [Ruler, SlidersHorizontal, FileCheck2, Truck];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl md:text-4xl font-black text-white mb-3">{t.howItWorks.heading}</h1>
      <p className="text-muted-foreground mb-12 max-w-2xl">
        Varje galler tillverkas efter dina mått. Så här går det till, från mått till monterat galler.
      </p>

      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-20">
        {t.howItWorks.steps.map((step, i) => {
          const Icon = icons[i];
          return (
            <li key={step.title} className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center gap-3 mb-3">
                <span className="flex items-center justify-center w-9 h-9 rounded-md bg-primary/10 text-primary"><Icon className="w-5 h-5" /></span>
                <span className="text-xs font-bold text-muted-foreground">Steg {i + 1}</span>
              </div>
              <h2 className="text-lg font-bold text-white mb-2">{step.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{step.text}</p>
            </li>
          );
        })}
      </ol>

      {/* Measuring guide */}
      <section id="sa-mater-du" className="scroll-mt-28">
        <h2 className="text-2xl md:text-3xl font-black text-white mb-4">Så mäter du</h2>
        <p className="text-muted-foreground mb-8 max-w-2xl">
          Gallret tillverkas efter dina mått, så det är viktigt att mäta rätt. Mät i millimeter och mät
          på flera ställen – använd det minsta måttet om öppningen inte är helt rak.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="font-bold text-white mb-2">1. Bestäm montagesätt</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong className="text-gray-200">Smygmontage:</strong> gallret sitter inne i smygen (hålet). Mät
              smygens bredd och höjd.<br />
              <strong className="text-gray-200">Utanpåliggande:</strong> gallret sitter utanpå väggen och täcker
              hela öppningen med lite marginal.
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="font-bold text-white mb-2">2. Mät bredd (B)</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Mät bredden överst, i mitten och nederst. Skriv ner det minsta måttet i millimeter.
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="font-bold text-white mb-2">3. Mät höjd (H)</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Mät höjden till vänster, i mitten och till höger. Skriv ner det minsta måttet i millimeter.
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="font-bold text-white mb-2">4. Dubbelkolla</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Osäker? Hör av dig till oss på info@sakerhetab.se eller 031-21 05 10 så hjälper vi dig. Montering
              erbjuds i Göteborgsområdet.
            </p>
          </div>
        </div>

        <div className="rounded-md border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-gray-200 mb-10">
          Tips: lägg till ca 5 mm spel vid smygmontage så gallret går lätt att montera. Är du osäker – välj
          utanpåliggande montage, det är mer förlåtande.
        </div>

        <Button asChild size="lg">
          <Link href="/konfigurator">Konfigurera ditt galler <ArrowRight className="w-4 h-4" /></Link>
        </Button>
      </section>
    </div>
  );
}
