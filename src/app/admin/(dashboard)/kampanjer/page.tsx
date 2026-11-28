import Link from 'next/link';
import { requireRole } from '@/lib/admin/auth';
import { listCampaigns } from '@/lib/admin/campaigns';
import { CAMPAIGN_TEMPLATES } from '@/lib/marketing/templates';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import NewCampaignButton from '@/components/admin/NewCampaignButton';

export const dynamic = 'force-dynamic';

const TABS = [
  { href: '/admin/kampanjer', label: 'Kampanjer' },
  { href: '/admin/kampanjer/prenumeranter', label: 'Prenumeranter' },
  { href: '/admin/kampanjer/segment', label: 'Segment' },
  { href: '/admin/kampanjer/kalender', label: 'Kalender' },
];
const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Utkast', cls: 'bg-white/10 text-gray-300 border-white/15' },
  scheduled: { label: 'Schemalagd', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  sending: { label: 'Skickar', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  sent: { label: 'Skickad', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  cancelled: { label: 'Avbruten', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
};

export default async function AdminCampaigns() {
  await requireRole(['owner', 'admin', 'support']);
  const campaigns = await listCampaigns();

  return (
    <div>
      <PageHeader title="Kampanjer" subtitle="E-postmarknadsföring med samtycke (GDPR)." actions={<NewCampaignButton templates={CAMPAIGN_TEMPLATES.map((t) => ({ key: t.key, name: t.name }))} />} />
      <div className="mb-4"><Tabs items={TABS.map((t) => ({ ...t, active: t.href === '/admin/kampanjer' }))} /></div>

      <DataTable
        columns={[{ label: 'Namn' }, { label: 'Ämne', className: 'hidden md:table-cell' }, { label: 'Status' }, { label: 'Skickade', align: 'right', className: 'hidden sm:table-cell' }, { label: 'Datum', className: 'hidden lg:table-cell' }]}
        isEmpty={campaigns.length === 0}
        empty="Inga kampanjer än. Skapa en från en mall eller tom."
      >
        {campaigns.map((c) => {
          const st = STATUS[c.status] ?? STATUS.draft;
          return (
            <Row key={c.id}>
              <td className="px-4 py-2.5"><Link href={`/admin/kampanjer/${c.id}`} className="text-white hover:text-primary font-medium">{c.name}</Link></td>
              <td className="px-4 py-2.5 text-gray-300 hidden md:table-cell truncate max-w-[280px]">{c.subject || '—'}</td>
              <td className="px-4 py-2.5"><span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span></td>
              <td className="px-4 py-2.5 text-right text-gray-300 hidden sm:table-cell">{c.sentCount || '—'}</td>
              <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">{(c.sentAt ?? c.scheduledAt ?? c.createdAt).slice(0, 10)}</td>
            </Row>
          );
        })}
      </DataTable>
    </div>
  );
}
