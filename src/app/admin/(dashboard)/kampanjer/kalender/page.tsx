import { requireRole } from '@/lib/admin/auth';
import { listOccasions } from '@/lib/admin/occasions';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import CreateDraftButton from '@/components/admin/CreateDraftButton';
import { OccasionRowControls, AddOccasion } from '@/components/admin/OccasionControls';

export const dynamic = 'force-dynamic';

const TABS = [
  { href: '/admin/kampanjer', label: 'Kampanjer' },
  { href: '/admin/kampanjer/prenumeranter', label: 'Prenumeranter' },
  { href: '/admin/kampanjer/segment', label: 'Segment' },
  { href: '/admin/kampanjer/kalender', label: 'Kalender' },
];

export default async function AdminCampaignCalendar() {
  await requireRole(['owner', 'admin', 'support']);
  const occasions = await listOccasions();

  return (
    <div>
      <PageHeader title="Kampanjer" subtitle="Svenska marknadsföringstillfällen med påminnelser — skapa en kampanj med ett klick." actions={<AddOccasion />} />
      <div className="mb-4"><Tabs items={TABS.map((t) => ({ ...t, active: t.href === '/admin/kampanjer/kalender' }))} /></div>

      <DataTable
        columns={[{ label: 'Tillfälle' }, { label: 'Datum', className: 'hidden sm:table-cell' }, { label: 'Om', align: 'right' }, { label: 'Inställningar', align: 'right', className: 'hidden md:table-cell' }, { label: '', align: 'right' }]}
        isEmpty={occasions.length === 0}
        empty="Inga tillfällen."
      >
        {occasions.map((o) => (
          <Row key={o.key}>
            <td className="px-4 py-2.5 text-foreground">{o.name}{o.custom && <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">eget</span>}</td>
            <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{o.date ?? '—'}</td>
            <td className="px-4 py-2.5 text-right text-gray-300">{o.daysUntil != null ? (o.daysUntil === 0 ? 'idag' : `${o.daysUntil} d`) : '—'}</td>
            <td className="px-4 py-2.5 hidden md:table-cell"><OccasionRowControls occKey={o.key} enabled={o.enabled} remindDays={o.remindDays} custom={o.custom} /></td>
            <td className="px-4 py-2.5 text-right">{o.enabled && <CreateDraftButton occasionKey={o.key} />}</td>
          </Row>
        ))}
      </DataTable>
    </div>
  );
}
