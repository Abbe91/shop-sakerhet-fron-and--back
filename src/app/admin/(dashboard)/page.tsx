import Link from 'next/link';
import { TrendingUp, Package, MessageSquare, AlertCircle } from 'lucide-react';
import { getOverviewStats } from '@/lib/admin/queries';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';
import type { OrderStatus } from '@/lib/orders/stateMachine';

export const dynamic = 'force-dynamic';

export default async function AdminOverview() {
  const s = await getOverviewStats();

  const cards = [
    { label: 'Intäkter (betalda)', value: formatKronor(s.revenueOre), icon: TrendingUp },
    { label: 'Ordrar totalt', value: String(s.orderCount), icon: Package },
    { label: 'Behöver åtgärd', value: String(s.needsAction), icon: AlertCircle },
    { label: 'Offerter & rådgivning', value: String(s.openQuotes + s.openConsultations), icon: MessageSquare },
  ];

  return (
    <div>
      <h1 className="text-2xl font-black text-white mb-6">Översikt</h1>

      {s.bankgiroMissing && (
        <div className="mb-6 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Bankgiro saknas i Inställningar. Manuella betalningsförfrågningar (bank/Swish) visar inga betalningsuppgifter förrän det är ifyllt.</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="rounded-lg border border-border bg-card p-5">
            <c.icon className="w-5 h-5 text-primary mb-3" />
            <div className="text-2xl font-black text-white">{c.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-white">Ordrar per status</h2>
          <Link href="/admin/orders" className="text-sm text-primary hover:underline">Alla ordrar →</Link>
        </div>
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
          {Object.entries(s.byStatus).sort((a, b) => b[1] - a[1]).map(([status, count]) => (
            <li key={status}>
              <Link href={`/admin/orders?status=${status}`} className="flex items-center justify-between rounded-md border border-border px-3 py-2 hover:border-primary transition-colors">
                <span className="text-gray-300">{ORDER_STATUS_LABEL_SV[status as OrderStatus] ?? status}</span>
                <span className="text-white font-bold">{count}</span>
              </Link>
            </li>
          ))}
          {Object.keys(s.byStatus).length === 0 && <li className="text-muted-foreground">Inga ordrar än.</li>}
        </ul>
      </div>
    </div>
  );
}
