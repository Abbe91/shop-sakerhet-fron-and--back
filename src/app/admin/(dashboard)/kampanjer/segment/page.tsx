import { requireRole } from '@/lib/admin/auth';
import { listSegments } from '@/lib/admin/segments';
import SegmentManager from '@/components/admin/SegmentManager';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';

export const dynamic = 'force-dynamic';

const TABS = [
  { href: '/admin/kampanjer', label: 'Kampanjer' },
  { href: '/admin/kampanjer/prenumeranter', label: 'Prenumeranter' },
  { href: '/admin/kampanjer/segment', label: 'Segment' },
  { href: '/admin/kampanjer/kalender', label: 'Kalender' },
];

export default async function AdminSegments() {
  await requireRole(['owner', 'admin', 'support']);
  const segments = await listSegments();
  return (
    <div>
      <PageHeader title="Kampanjer" subtitle="Sparade segment för utskick — antal mottagare räknas bland samtyckta kontakter." />
      <div className="mb-4"><Tabs items={TABS.map((t) => ({ ...t, active: t.href === '/admin/kampanjer/segment' }))} /></div>
      <SegmentManager segments={segments} />
    </div>
  );
}
