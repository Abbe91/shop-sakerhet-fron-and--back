import { getPricingData, getPriceHistory } from '@/lib/admin/pricing';
import PricingEditor from '@/components/admin/PricingEditor';
import PriceSimulator from '@/components/admin/PriceSimulator';

export const dynamic = 'force-dynamic';

export default async function AdminPricing() {
  const [data, history] = await Promise.all([getPricingData(), getPriceHistory(20)]);

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-black text-white mb-6">Produkter &amp; priser</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <PricingEditor data={data} />

        <div className="space-y-6">
          <PriceSimulator
            thicknesses={data.thicknesses.map((t) => t.thicknessMm)}
            extras={data.extras.map((e) => ({ code: e.code, label: e.label }))}
          />

          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Prishistorik</h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">Inga ändringar än.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {history.map((h, i) => (
                  <li key={i} className="border-b border-border pb-2 last:border-0">
                    <div className="text-gray-300">{h.entity} · {h.entityRef}</div>
                    <div className="text-muted-foreground">{new Date(h.changedAt).toLocaleString('sv-SE')}</div>
                    <div className="text-muted-foreground truncate">{JSON.stringify(h.oldValue)} → {JSON.stringify(h.newValue)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
