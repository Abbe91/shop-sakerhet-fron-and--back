import { Download, Users, MailCheck, MailX, Ban } from 'lucide-react';
import { requireRole } from '@/lib/admin/auth';
import { listSubscribers, getSubscriberCounts } from '@/lib/admin/subscribers';
import { listSegments } from '@/lib/admin/segments';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import StatCard from '@/components/admin/ui/StatCard';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import { Button } from '@/components/ui/button';
import SubscriberControls from '@/components/admin/SubscriberControls';
import ImportContacts from '@/components/admin/ImportContacts';

export const dynamic = 'force-dynamic';

const field = 'rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const STATUS: Record<string, { label: string; cls: string }> = {
  subscribed: { label: 'Prenumererar', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  pending: { label: 'Väntar bekräftelse', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  unsubscribed: { label: 'Avregistrerad', cls: 'bg-white/10 text-gray-300 border-white/15' },
  none: { label: 'Inget samtycke', cls: 'bg-white/10 text-gray-300 border-white/15' },
};
const SOURCE: Record<string, string> = { checkout: 'Kassa', account: 'Konto', consultation: 'Rådgivning', footer: 'Sidfot', manual: 'Manuell', import: 'Import' };

const TABS = [
  { href: '/admin/kampanjer', label: 'Kampanjer' },
  { href: '/admin/kampanjer/prenumeranter', label: 'Prenumeranter' },
  { href: '/admin/kampanjer/segment', label: 'Segment' },
  { href: '/admin/kampanjer/kalender', label: 'Kalender' },
];

export default async function AdminSubscribers({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  await requireRole(['owner', 'admin', 'support']);
  const segments = await listSegments();
  const segment = searchParams.segment ? segments.find((s) => s.id === searchParams.segment) : undefined;
  const f = { status: searchParams.status ?? 'all', type: searchParams.type ?? 'all', source: searchParams.source ?? 'all', q: searchParams.q, criteria: segment?.criteria };
  const [rows, counts] = await Promise.all([listSubscribers(f), getSubscriberCounts()]);

  return (
    <div>
      <PageHeader title="Kampanjer" subtitle="E-postmarknadsföring med samtycke (GDPR)." actions={
        <Button asChild variant="outline" size="sm"><a href="/admin/kampanjer/prenumeranter/export"><Download className="w-4 h-4" /> Exportera CSV</a></Button>
      } />

      <div className="mb-4"><Tabs items={TABS.map((t) => ({ ...t, active: t.href === '/admin/kampanjer/prenumeranter' }))} /></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={MailCheck} color="green" label="Prenumererar" value={String(counts.subscribed)} />
        <StatCard icon={Users} color="amber" label="Väntar bekräftelse" value={String(counts.pending)} />
        <StatCard icon={MailX} color="blue" label="Avregistrerade" value={String(counts.unsubscribed)} />
        <StatCard icon={Ban} color="red" label="Spärrade" value={String(counts.suppressed)} />
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/kampanjer/prenumeranter">
        <input name="q" defaultValue={f.q} placeholder="Sök e-post, namn, tagg" className={`${field} min-w-[200px]`} />
        <select name="status" defaultValue={f.status} className={field}>
          <option value="all">Alla statusar</option><option value="subscribed">Prenumererar</option><option value="pending">Väntar</option><option value="unsubscribed">Avregistrerad</option><option value="none">Inget samtycke</option>
        </select>
        <select name="type" defaultValue={f.type} className={field}><option value="all">Alla kunder</option><option value="private">Privat</option><option value="business">Företag</option></select>
        <select name="source" defaultValue={f.source} className={field}>
          <option value="all">Alla källor</option><option value="checkout">Kassa</option><option value="footer">Sidfot</option><option value="consultation">Rådgivning</option><option value="account">Konto</option><option value="import">Import</option>
        </select>
        <select name="segment" defaultValue={searchParams.segment ?? ''} className={field}>
          <option value="">Alla segment</option>
          {segments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <Button type="submit" variant="outline" size="sm">Filtrera</Button>
      </form>

      <ImportContacts />

      <DataTable
        columns={[{ label: 'Kontakt' }, { label: 'Status' }, { label: 'Källa', className: 'hidden md:table-cell' }, { label: 'Taggar', className: 'hidden lg:table-cell' }, { label: 'Ordrar', align: 'right', className: 'hidden lg:table-cell' }, { label: '', align: 'right' }]}
        isEmpty={rows.length === 0}
        empty="Inga prenumeranter matchar."
      >
        {rows.map((c) => {
          const st = STATUS[c.consentStatus] ?? STATUS.none;
          return (
            <Row key={c.id}>
              <td className="px-4 py-2.5">
                <div className="text-foreground">{c.name || c.email}</div>
                {c.name && <div className="text-xs text-muted-foreground">{c.email}</div>}
              </td>
              <td className="px-4 py-2.5">
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
                {c.suppressed && <span className="ml-1 inline-flex items-center rounded-full border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-[10px] text-red-300">Spärrad</span>}
                {c.softOptin && <span className="ml-1 text-[10px] text-muted-foreground">mjuk</span>}
              </td>
              <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{SOURCE[c.consentSource] ?? (c.consentSource || '—')}</td>
              <td className="px-4 py-2.5 hidden lg:table-cell">{c.tags.length ? c.tags.map((t) => <span key={t} className="mr-1 inline-flex rounded-full bg-secondary px-2 py-0.5 text-[10px] text-gray-300">{t}</span>) : <span className="text-muted-foreground text-xs">—</span>}</td>
              <td className="px-4 py-2.5 text-right text-gray-300 hidden lg:table-cell">{c.ordersCount}</td>
              <td className="px-4 py-2.5"><SubscriberControls c={c} /></td>
            </Row>
          );
        })}
      </DataTable>

      <p className="mt-4 text-xs text-muted-foreground">Mjuk opt-in är avstängd som standard och bör endast användas för befintliga kunder som erbjudits avregistrering vid köp (marknadsföringslagen). Segment och import kommer i nästa steg.</p>
    </div>
  );
}
