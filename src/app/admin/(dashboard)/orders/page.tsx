import Link from 'next/link';
import { listOrders } from '@/lib/admin/queries';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';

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
      <PageHeader title="Ordrar" subtitle={`${orders.length} ordrar`} />

      <div className="mb-4">
        <Tabs items={TABS.map((t) => ({ href: `/admin/orders?status=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ''}`, label: t.label, active: status === t.value }))} />
      </div>

      <form className="mb-4" action="/admin/orders">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Sök ordernummer eller e-post" className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </form>

      <DataTable
        columns={[{ label: 'Order' }, { label: 'Kund', className: 'hidden sm:table-cell' }, { label: 'Datum', className: 'hidden md:table-cell' }, { label: 'Status' }, { label: 'Belopp', align: 'right' }]}
        isEmpty={orders.length === 0}
        empty="Inga ordrar matchar."
      >
        {orders.map((o) => (
          <Row key={o.orderNumber}>
            <td className="px-4 py-2.5"><Link href={`/admin/orders/${o.orderNumber}`} className="font-mono text-white hover:text-primary">{o.orderNumber}</Link></td>
            <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{o.customerName || '—'}</td>
            <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{o.placedAt ? new Date(o.placedAt).toISOString().slice(0, 10) : '—'}</td>
            <td className="px-4 py-2.5"><StatusBadge kind="order" status={o.status} /></td>
            <td className="px-4 py-2.5 text-right text-white"><Money ore={o.totalOre} /></td>
          </Row>
        ))}
      </DataTable>
    </div>
  );
}
