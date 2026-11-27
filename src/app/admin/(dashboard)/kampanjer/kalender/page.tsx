import { requireRole } from '@/lib/admin/auth';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import Panel from '@/components/admin/ui/Panel';

export const dynamic = 'force-dynamic';

const TABS = [
  { href: '/admin/kampanjer', label: 'Kampanjer' },
  { href: '/admin/kampanjer/prenumeranter', label: 'Prenumeranter' },
  { href: '/admin/kampanjer/segment', label: 'Segment' },
  { href: '/admin/kampanjer/kalender', label: 'Kalender' },
];

export default async function AdminCampaignCalendar() {
  await requireRole(['owner', 'admin', 'support']);
  return (
    <div>
      <PageHeader title="Kampanjer" subtitle="E-postmarknadsföring med samtycke (GDPR)." />
      <div className="mb-4"><Tabs items={TABS.map((t) => ({ ...t, active: t.href === '/admin/kampanjer/kalender' }))} /></div>
      <Panel title="Kampanjkalender">
        <p className="text-sm text-muted-foreground">Kalender med svenska tillfällen (Black Friday, Jul, Midsommar m.fl.) och påminnelser byggs i en senare checkpoint.</p>
      </Panel>
    </div>
  );
}
