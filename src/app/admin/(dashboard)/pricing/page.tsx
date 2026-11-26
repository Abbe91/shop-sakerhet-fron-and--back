import { getPricingData, getPriceHistory } from '@/lib/admin/pricing';
import PricingEditor from '@/components/admin/PricingEditor';
import PriceSimulator from '@/components/admin/PriceSimulator';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';

export const dynamic = 'force-dynamic';

export default async function AdminPricing() {
  const [data, history] = await Promise.all([getPricingData(), getPriceHistory(20)]);

  return (
    <div className="max-w-5xl">
      <PageHeader title="Modeller & priser" subtitle="Stålpris, tillägg, marginal och moms — ändringar gäller direkt i kalkylen och loggas." />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <PricingEditor data={data} />

        <div className="space-y-6">
          <PriceSimulator
            thicknesses={data.thicknesses.map((t) => t.thicknessMm)}
            extras={data.extras.map((e) => ({ code: e.code, label: e.label }))}
          />

          <Panel title="Prishistorik">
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
          </Panel>
        </div>
      </div>
    </div>
  );
}
