import Link from 'next/link';
import { listQuotes } from '@/lib/admin/quotes';
import { formatKronor } from '@/lib/money';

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
      <h1 className="text-2xl font-black text-white mb-6">Offerter &amp; Rådgivning</h1>

      <div className="flex flex-wrap gap-2 mb-4">
        {KINDS.map((k) => (
          <Link key={k.value} href={`/admin/quotes${k.value ? `?kind=${k.value}` : ''}`}
            className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${kind === k.value ? 'border-primary bg-primary/10 text-white' : 'border-border text-muted-foreground hover:text-white'}`}>
            {k.label}
          </Link>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-muted-foreground text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nummer</th>
              <th className="text-left px-4 py-2 font-medium hidden sm:table-cell">Typ</th>
              <th className="text-left px-4 py-2 font-medium">Kund</th>
              <th className="text-left px-4 py-2 font-medium">Status</th>
              <th className="text-right px-4 py-2 font-medium">Pris</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-white/5">
                <td className="px-4 py-2.5"><Link href={`/admin/quotes/${r.id}`} className="font-mono text-white hover:text-primary">{r.quoteNumber}</Link></td>
                <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{KIND_LABEL[r.kind] ?? r.kind}</td>
                <td className="px-4 py-2.5 text-gray-300">{r.name || r.email}</td>
                <td className="px-4 py-2.5 text-gray-300">{r.status}</td>
                <td className="px-4 py-2.5 text-right text-white">{r.priceInclOre != null ? formatKronor(r.priceInclOre) : '—'}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Inga förfrågningar.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
