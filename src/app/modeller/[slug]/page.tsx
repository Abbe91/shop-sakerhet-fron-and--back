import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getModelBySlug } from '@/lib/models/queries';
import { modelSvg } from '@/lib/models/modelSvgs';
import { company } from '@/lib/config/company';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const model = await getModelBySlug(params.slug);
  if (!model) return { title: 'Modell' };
  return {
    title: model.name,
    description: model.shortDesc,
  };
}

export default async function ModelPage({ params }: { params: { slug: string } }) {
  const model = await getModelBySlug(params.slug);
  if (!model) notFound();

  const configurable = !model.requiresQuote;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <Link href="/modeller" className="text-sm text-muted-foreground hover:text-white transition-colors">← Alla modeller</Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mt-6">
        <div className="rounded-lg border border-border bg-card overflow-hidden aspect-[4/3]">
          <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: modelSvg(model.code) }} />
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Modell {model.code}</span>
          <h1 className="text-3xl md:text-4xl font-black text-white mt-2 mb-4">{model.name}</h1>
          <p className="text-muted-foreground leading-relaxed mb-6">{model.description || model.shortDesc}</p>

          <ul className="space-y-2 mb-8 text-sm text-gray-300">
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary" /> Måttbeställt: {model.minWidthMm}–{model.maxWidthMm} × {model.minHeightMm}–{model.maxHeightMm} mm</li>
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary" /> Godstjocklek 4, 6, 8, 10, 12 mm</li>
            {model.openableAllowed && <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary" /> Kan göras öppningsbart med lås</li>}
            {model.isWelded && <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary" /> Svetsat smidesgaller</li>}
            <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary" /> 3 års garanti · tillverkat i Sverige</li>
          </ul>

          {configurable ? (
            <Button asChild size="lg">
              <Link href={`/konfigurator?modell=${model.code}`}>
                Konfigurera &amp; se pris
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          ) : (
            <Button asChild size="lg" variant="outline">
              <a href={model.code === 'K' ? company.designerUrl : company.mainSiteUrl} target="_blank" rel="noopener noreferrer">
                {model.code === 'K' ? 'Designa på sakerhetab.se' : 'Begär offert på sakerhetab.se'}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          )}
          {!configurable && (
            <p className="text-xs text-muted-foreground mt-3">
              Modell {model.code} hanteras på huvudsajten sakerhetab.se (pris enligt offert).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
