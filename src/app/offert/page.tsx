import type { Metadata } from 'next';
import QuoteForm from '@/components/quote/QuoteForm';
import { getModels } from '@/lib/models/queries';

export const metadata: Metadata = {
  title: 'Begär offert',
  description: 'Begär offert för modell K (egendesignat) och S (smidesgaller) eller mått utanför standard.',
};

export const dynamic = 'force-dynamic';

export default async function OffertPage({
  searchParams,
}: {
  searchParams: { modell?: string; design?: string };
}) {
  const models = await getModels();
  const options = models.map((m) => ({ code: m.code, name: m.name }));

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl md:text-4xl font-black text-white mb-3">Begär offert</h1>
      <p className="text-muted-foreground mb-8">
        För modell K (egendesignat) och S (smidesgaller), samt mått utanför standard, lämnar du en
        offertförfrågan. Vi återkommer med ett pris och en ritning att godkänna innan tillverkning.
      </p>
      {options.length === 0 ? (
        <p className="text-muted-foreground">Kunde inte ladda modeller just nu.</p>
      ) : (
        <QuoteForm models={options} initialModel={searchParams.modell} designRef={searchParams.design} />
      )}
    </div>
  );
}
