import Link from 'next/link';
import { listOrders } from '@/lib/admin/queries';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/orders/stateMachine';
import { formatKronor } from '@/lib/money';

export const dynamic = 'force-dynamic';

const TABS: { value: string; label: string }[] = [
  { value: 'all', label: 'Alla' },
  { value: 'awaiting_payment', label: 'Väntar betalning' },
  { value: 'in_production', label: 'I produktion' },
  { value: 'ready_to_ship', label: 'Klar för leverans' },
  { value: 'shipped', label: 'Skickad' },
  { value: 'on_hold', label: 'Pausad' },
];

export default async function AdminOrders({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  const status = searchParams.status ?? 'all';
  const q = searchParams.q ?? '';
  const orders = await listOrders({ status, q });

  return (
    <div>
      <h1 className="text-2xl font-black text-white mb-6">Ordrar</h1>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {TABS.map((t) => (
          <Link key={t.value} href={`/admin/orders?status=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
            className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${status === t.value ? 'border-primary bg-primary/10 text-white' : 'border-border text-muted-foreground hover:text-white'}`}>
            {t.label}
          </Link>
        ))}
      </div>

      <form className="mb-4" action="/admin/orders">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Sök ordernummer eller e-post" className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </form>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-muted-foreground text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Order</th>
              <th className="text-left px-4 py-2 font-medium hidden sm:table-cell">Kund</th>
              <th className="text-left px-4 py-2 font-medium">Status</th>
              <th className="text-right px-4 py-2 font-medium">Belopp</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.orderNumber} className="border-t border-border hover:bg-white/5">
                <td className="px-4 py-2.5"><Link href={`/admin/orders/${o.orderNumber}`} className="font-mono text-white hover:text-primary">{o.orderNumber}</Link></td>
                <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{o.customerName || '—'}</td>
                <td className="px-4 py-2.5"><span className="text-gray-300">{ORDER_STATUS_LABEL_SV[o.status] ?? o.status}</span></td>
                <td className="px-4 py-2.5 text-right text-white">{formatKronor(o.totalOre)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Inga ordrar.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground mt-2">Visar senaste {orders.length} ordrar. Giltiga statusar: {ORDER_STATUSES.length}.</p>
    </div>
  );
}
