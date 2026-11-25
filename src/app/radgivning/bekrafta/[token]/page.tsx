import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import ConfirmSpecButton from '@/components/consultation/ConfirmSpecButton';
import { getConsultationByToken } from '@/lib/consultations/queries';
import { formatKronor } from '@/lib/money';

export const metadata: Metadata = { title: 'Bekräfta specifikation', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ConfirmPage({ params }: { params: { token: string } }) {
  const c = await getConsultationByToken(params.token);

  if (!c) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
        <h1 className="text-2xl font-black text-white mb-3">Länken är ogiltig</h1>
        <p className="text-muted-foreground">Kontrollera länken eller kontakta oss på info@sakerhetab.se.</p>
      </div>
    );
  }

  const cfg = c.config ?? {};
  const row = (label: string, value: unknown) =>
    value != null && value !== '' ? (
      <div className="flex justify-between py-1 text-sm">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-gray-200">{String(value)}</dd>
      </div>
    ) : null;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl font-black text-white mb-2">Bekräfta din specifikation</h1>
      <p className="text-muted-foreground mb-8">
        Rådgivning {c.quoteNumber}. Granska specifikationen nedan och bekräfta att måtten stämmer innan vi tillverkar.
      </p>

      <dl className="rounded-lg border border-border bg-card p-6 mb-6 divide-y divide-border">
        {row('Modell', (cfg as Record<string, unknown>).modelName ?? (cfg as Record<string, unknown>).modelCode)}
        {row('Bredd', `${String((cfg as Record<string, unknown>).widthMm)} mm`)}
        {row('Höjd', `${String((cfg as Record<string, unknown>).heightMm)} mm`)}
        {row('Godstjocklek', `${String((cfg as Record<string, unknown>).thicknessMm)} mm`)}
        {row('Antal', (cfg as Record<string, unknown>).quantity)}
        {c.priceInclOre != null && (
          <div className="flex justify-between py-2 text-sm font-bold">
            <dt className="text-white">Pris (inkl. moms)</dt>
            <dd className="text-white">{formatKronor(c.priceInclOre)}</dd>
          </div>
        )}
      </dl>

      {c.confirmed ? (
        <p className="flex items-center gap-2 text-sm text-white"><CheckCircle2 className="w-4 h-4 text-primary" /> Specifikationen är redan bekräftad. Vi återkommer om betalning.</p>
      ) : (
        <ConfirmSpecButton token={params.token} />
      )}
    </div>
  );
}
