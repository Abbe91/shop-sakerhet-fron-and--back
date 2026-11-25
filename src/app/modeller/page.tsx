import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getModels } from '@/lib/models/queries';
import { modelSvg } from '@/lib/models/modelSvgs';
import { company } from '@/lib/config/company';

export const metadata: Metadata = {
  title: 'Modeller',
  description: 'Modell A, B, C, D, K och S – måttbeställda fönstergaller i stål. Varje galler tillverkas efter dina mått.',
};

export const dynamic = 'force-dynamic';

export default async function ModellerPage() {
  const models = await getModels();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <div className="max-w-2xl mb-12">
        <h1 className="text-3xl md:text-4xl font-black text-white mb-3">Våra modeller</h1>
        <p className="text-muted-foreground">
          Inget säljs i standardmått. Modellerna är formmallar – gallret tillverkas efter dina mått.
          A, B, C och D konfigurerar du direkt; K och S offereras.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {models.map((m) => (
          <div key={m.code} className="group bg-card border border-border rounded-lg overflow-hidden hover:border-primary transition-colors flex flex-col">
            <Link href={`/modeller/${m.slug}`} className="block aspect-[4/3] bg-secondary">
              <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: modelSvg(m.code) }} />
            </Link>
            <div className="p-6 flex flex-col flex-1">
              <h2 className="text-lg font-bold text-white mb-1">
                <Link href={`/modeller/${m.slug}`} className="hover:text-primary transition-colors">{m.name}</Link>
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4 flex-1">{m.shortDesc}</p>
              {m.requiresQuote ? (
                <Button asChild variant="outline" size="sm">
                  <a href={m.code === 'K' ? company.designerUrl : company.mainSiteUrl} target="_blank" rel="noopener noreferrer">
                    {m.code === 'K' ? 'Designa på sakerhetab.se' : 'Offert på sakerhetab.se'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href={`/konfigurator?modell=${m.code}`}>
                    Konfigurera
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
