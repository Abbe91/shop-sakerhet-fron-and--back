import Link from 'next/link';
import { TrendingUp, Package, MessageSquare, AlertCircle } from 'lucide-react';
import { getOverviewStats } from '@/lib/admin/queries';
import PageHeader from '@/components/admin/ui/PageHeader';
import StatCard from '@/components/admin/ui/StatCard';
import Panel from '@/components/admin/ui/Panel';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import { formatKronor } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminOverview() {
  const s = await getOverviewStats();

  return (
    <div>
      <PageHeader title="Översikt" subtitle="Status och vad som behöver åtgärdas idag." />

      {s.bankgiroMissing && (
        <div className="mb-6 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Bankgiro saknas i Inställningar. Manuella betalningsförfrågningar (bank/Swish) visar inga betalningsuppgifter förrän det är ifyllt.</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={TrendingUp} label="Intäkter (betalda ordrar)" value={formatKronor(s.revenueOre)} context="inkl. moms" />
        <StatCard icon={Package} label="Ordrar totalt" value={String(s.orderCount)} />
        <StatCard icon={AlertCircle} label="Behöver åtgärd" value={String(s.needsAction)} tone={s.needsAction > 0 ? 'warning' : 'default'} context="att betala / i produktion / att skicka" />
        <StatCard icon={MessageSquare} label="Rådgivning & offerter" value={String(s.openQuotes + s.openConsultations)} context={`${s.openConsultations} rådgivning · ${s.openQuotes} offert`} />
      </div>

      <Panel title="Ordrar per status" actions={<Link href="/admin/orders" className="text-sm text-primary hover:underline">Alla ordrar →</Link>}>
        {Object.keys(s.byStatus).length === 0 ? (
          <p className="text-muted-foreground text-sm">Inga ordrar än.</p>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(s.byStatus).sort((a, b) => b[1] - a[1]).map(([status, count]) => (
              <li key={status}>
                <Link href={`/admin/orders?status=${status}`} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 hover:border-primary transition-colors">
                  <StatusBadge kind="order" status={status} />
                  <span className="text-white font-bold">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
