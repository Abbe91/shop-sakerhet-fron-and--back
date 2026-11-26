import Link from 'next/link';
import { listQuotes } from '@/lib/admin/quotes';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';

export const dynamic = 'force-dynamic';

const KINDS = [
  { value: '', label: 'Alla' },
  { value: 'consultation', label: 'Rådgivning' },
  { value: 'quote', label: 'Offerter' },
];
const KIND_LABEL: Record<string, string> = { consultation: 'Rådgivning', quote: 'Offert' };

export default async function AdminQuotes({ searchParams }: { searchParams: { kind?: string; status?: string } }) {
  const kind = searchParams.kind ?? '';
  const rows = await listQuotes({ kind, status: searchParams.status });

  return (
    <div>
      <PageHeader title="Rådgivning & offerter" subtitle={`${rows.length} förfrågningar`} />
      <div className="mb-4">
        <Tabs items={KINDS.map((k) => ({ href: `/admin/quotes${k.value ? `?kind=${k.value}` : ''}`, label: k.label, active: kind === k.value }))} />
      </div>

      <DataTable
        columns={[{ label: 'Nummer' }, { label: 'Typ', className: 'hidden sm:table-cell' }, { label: 'Kund' }, { label: 'Status' }, { label: 'Pris', align: 'right' }]}
        isEmpty={rows.length === 0}
        empty="Inga förfrågningar."
      >
        {rows.map((r) => (
          <Row key={r.id}>
            <td className="px-4 py-2.5"><Link href={`/admin/quotes/${r.id}`} className="font-mono text-white hover:text-primary">{r.quoteNumber}</Link></td>
            <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{KIND_LABEL[r.kind] ?? r.kind}</td>
            <td className="px-4 py-2.5 text-gray-300">{r.name || r.email}</td>
            <td className="px-4 py-2.5"><StatusBadge kind="quote" status={r.status} /></td>
            <td className="px-4 py-2.5 text-right text-white">{r.priceInclOre != null ? <Money ore={r.priceInclOre} /> : '—'}</td>
          </Row>
        ))}
      </DataTable>
    </div>
  );
}
