import Link from 'next/link';
import { listOrders } from '@/lib/admin/queries';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';
import { billingStatusLabel, type BillingStatus } from '@/lib/billing/billingStatus';

export const dynamic = 'force-dynamic';

const BILLING_HUE: Record<BillingStatus, string> = {
  paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unpaid: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  overdue: 'bg-red-500/15 text-red-300 border-red-500/30',
  refunded: 'bg-white/10 text-gray-300 border-white/15',
  partial: 'bg-white/10 text-gray-300 border-white/15',
};
function BillingStatusPill({ status }: { status: BillingStatus }) {
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${BILLING_HUE[status]}`}>{billingStatusLabel(status)}</span>;
}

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
      <PageHeader title="Ordrar" subtitle={`${orders.length} ordrar`} />

      <div className="mb-4">
        <Tabs items={TABS.map((t) => ({ href: `/admin/orders?status=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ''}`, label: t.label, active: status === t.value }))} />
      </div>

      <form className="mb-4" action="/admin/orders">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Sök ordernummer eller e-post" className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </form>

      <DataTable
        columns={[{ label: 'Order' }, { label: 'Kund', className: 'hidden sm:table-cell' }, { label: 'Datum', className: 'hidden lg:table-cell' }, { label: 'Status' }, { label: 'Betalning', className: 'hidden md:table-cell' }, { label: 'Betalsätt', className: 'hidden lg:table-cell' }, { label: 'Belopp', align: 'right' }]}
        isEmpty={orders.length === 0}
        empty="Inga ordrar matchar."
      >
        {orders.map((o) => (
          <Row key={o.orderNumber}>
            <td className="px-4 py-2.5"><Link href={`/admin/orders/${o.orderNumber}`} className="font-mono text-white hover:text-primary">{o.orderNumber}</Link></td>
            <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{o.customerName || '—'}</td>
            <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">{o.placedAt ? new Date(o.placedAt).toISOString().slice(0, 10) : '—'}</td>
            <td className="px-4 py-2.5"><StatusBadge kind="order" status={o.status} /></td>
            <td className="px-4 py-2.5 hidden md:table-cell"><BillingStatusPill status={o.billingStatus} /></td>
            <td className="px-4 py-2.5 text-gray-300 hidden lg:table-cell">{o.methodLabel}</td>
            <td className="px-4 py-2.5 text-right text-white"><Money ore={o.totalOre} /></td>
          </Row>
        ))}
      </DataTable>
    </div>
  );
}
