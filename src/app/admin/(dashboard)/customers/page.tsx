import Link from 'next/link';
import { listCustomers } from '@/lib/admin/customers';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import Money from '@/components/admin/ui/Money';

export const dynamic = 'force-dynamic';

const TABS: { value: string; label: string }[] = [
  { value: 'all', label: 'Alla' },
  { value: 'private', label: 'Privat' },
  { value: 'business', label: 'Företag' },
];

export default async function AdminCustomers({ searchParams }: { searchParams: { type?: string; q?: string } }) {
  const type = searchParams.type ?? 'all';
  const q = searchParams.q ?? '';
  const customers = await listCustomers({ type, q });

  return (
    <div>
      <PageHeader title="Kunder" subtitle={`${customers.length} kunder`} />

      <div className="mb-4">
        <Tabs items={TABS.map((t) => ({ href: `/admin/customers?type=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ''}`, label: t.label, active: type === t.value }))} />
      </div>

      <form className="mb-4" action="/admin/customers">
        <input type="hidden" name="type" value={type} />
        <input name="q" defaultValue={q} placeholder="Sök namn, e-post, företag eller org.nr" className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </form>

      <DataTable
        columns={[{ label: 'Kund' }, { label: 'Typ', className: 'hidden sm:table-cell' }, { label: 'Ordrar', align: 'right', className: 'hidden md:table-cell' }, { label: 'Senaste', className: 'hidden lg:table-cell' }, { label: 'Spenderat', align: 'right' }]}
        isEmpty={customers.length === 0}
        empty="Inga kunder matchar."
      >
        {customers.map((c) => (
          <Row key={c.id}>
            <td className="px-4 py-2.5">
              <Link href={`/admin/customers/${c.id}`} className="text-white hover:text-primary">
                {c.type === 'business' ? (c.companyName || c.name || c.email) : (c.name || c.email)}
              </Link>
              <div className="text-xs text-muted-foreground">{c.email}</div>
            </td>
            <td className="px-4 py-2.5 hidden sm:table-cell">
              <span className="text-gray-300">{c.type === 'business' ? 'Företag' : 'Privat'}</span>
              {c.type === 'business' && c.invoiceEnabled && <span className="ml-2 inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300">Faktura</span>}
            </td>
            <td className="px-4 py-2.5 text-right text-gray-300 hidden md:table-cell">{c.orderCount}</td>
            <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">{c.lastOrderAt ? new Date(c.lastOrderAt).toISOString().slice(0, 10) : '—'}</td>
            <td className="px-4 py-2.5 text-right text-white"><Money ore={c.totalSpentOre} /></td>
          </Row>
        ))}
      </DataTable>
    </div>
  );
}
