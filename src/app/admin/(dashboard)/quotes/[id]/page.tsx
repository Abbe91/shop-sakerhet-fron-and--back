import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuoteDetail } from '@/lib/admin/quotes';
import QuoteActions from '@/components/admin/QuoteActions';
import { formatKronor } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminQuoteDetail({ params }: { params: { id: string } }) {
  const q = await getQuoteDetail(params.id);
  if (!q) notFound();

  const cfg = (q.config ?? {}) as Record<string, unknown>;
  const spec = q.config
    ? { widthMm: Number(cfg.widthMm) || 1000, heightMm: Number(cfg.heightMm) || 1000, thicknessMm: Number(cfg.thicknessMm) || 6, quantity: Number(cfg.quantity) || q.quantity }
    : null;

  const row = (label: string, value: unknown) =>
    value != null && value !== '' && value !== false ? (
      <div className="flex justify-between py-0.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="text-gray-200">{String(value)}</dd></div>
    ) : null;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/quotes" className="text-sm text-muted-foreground hover:text-white">← Offerter &amp; Rådgivning</Link>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 mb-6">
        <h1 className="text-2xl font-black text-white">{q.quoteNumber}</h1>
        <span className="rounded-full border border-border px-3 py-1 text-sm text-gray-300">{q.kind === 'consultation' ? 'Rådgivning' : 'Offert'} · {q.status}</span>
      </div>

      {q.convertedOrderNumber && (
        <p className="mb-4 text-sm text-primary">Konverterad till order <Link href={`/admin/orders/${q.convertedOrderNumber}`} className="underline font-mono">{q.convertedOrderNumber}</Link></p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Kund</h2>
            <div className="space-y-1 text-sm text-gray-300">
              <div>{q.name}</div>
              <div className="text-muted-foreground">{q.email}{q.phone ? ` · ${q.phone}` : ''}</div>
              {q.companyName && <div className="text-muted-foreground">{q.companyName} {q.orgNumber}</div>}
              {q.preferredContactTime && <div className="text-muted-foreground">Kontakttid: {q.preferredContactTime}</div>}
            </div>
            {q.message && <p className="mt-3 text-sm text-gray-300 whitespace-pre-wrap border-t border-border pt-3">{q.message}</p>}
            {q.photoUrl && <a href={q.photoUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-primary hover:underline">Visa bifogat foto →</a>}
          </section>

          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Konfiguration</h2>
            {q.config ? (
              <dl>
                {row('Modell', cfg.modelName ?? q.modelCode)}
                {row('Mått', `${String(cfg.widthMm)}×${String(cfg.heightMm)} mm`)}
                {row('Godstjocklek', `${String(cfg.thicknessMm)} mm`)}
                {row('Öppningsbart', cfg.openable ? 'Ja' : null)}
                {row('Lås', cfg.lockType)}
                {row('Montering', cfg.mounting)}
                {row('Yta', cfg.surface)}
                {row('RAL', cfg.ralCode)}
                {row('Antal', cfg.quantity ?? q.quantity)}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Ingen konfiguration.</p>
            )}
            <div className="mt-3 border-t border-border pt-3 text-sm flex justify-between">
              <span className="text-muted-foreground">Pris (inkl. moms)</span>
              <span className="text-white font-bold">{q.priceInclOre != null ? formatKronor(q.priceInclOre) : '— ej satt'}</span>
            </div>
            {q.specConfirmedAt && <p className="text-[11px] text-primary mt-2">Kunden bekräftade specifikationen {new Date(q.specConfirmedAt).toLocaleString('sv-SE')}</p>}
          </section>
        </div>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="font-bold text-white mb-3">Åtgärder</h2>
          <QuoteActions id={q.id} kind={q.kind} status={q.status} priceInclOre={q.priceInclOre} spec={spec} specConfirmed={q.specConfirmedAt != null} converted={q.convertedOrderNumber != null} />
        </section>
      </div>
    </div>
  );
}
