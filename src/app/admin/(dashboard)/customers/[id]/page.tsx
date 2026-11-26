import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAdminUser } from '@/lib/admin/auth';
import { canManage } from '@/lib/admin/auth';
import { getCustomerDetail } from '@/lib/admin/customers';
import { getCustomerTimeline } from '@/lib/admin/crm';
import { CustomerNotes, InvoiceControl } from '@/components/admin/CustomerControls';
import CustomerCrm from '@/components/admin/CustomerCrm';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';
import DataTable, { Row } from '@/components/admin/ui/DataTable';

export const dynamic = 'force-dynamic';

export default async function AdminCustomerDetail({ params }: { params: { id: string } }) {
  const admin = await getAdminUser();
  const c = await getCustomerDetail(params.id);
  if (!c) notFound();
  const timeline = await getCustomerTimeline(params.id);

  const displayName = c.type === 'business' ? (c.companyName || c.name) : c.name;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/customers" className="text-sm text-muted-foreground hover:text-white">← Kunder</Link>
      <div className="mt-2">
        <PageHeader
          title={displayName || c.email}
          subtitle={c.type === 'business' ? 'Företagskund' : 'Privatkund'}
          actions={<span className="text-sm text-muted-foreground">Kund sedan {new Date(c.createdAt).toISOString().slice(0, 10)}</span>}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6">
          <Panel title="Kontaktuppgifter">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">Namn</dt><dd className="text-gray-200">{c.name || '—'}</dd></div>
              <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">E-post</dt><dd className="text-gray-200">{c.email}</dd></div>
              {c.phone && <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">Telefon</dt><dd className="text-gray-200">{c.phone}</dd></div>}
              {c.type === 'business' && (
                <>
                  <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">Företag</dt><dd className="text-gray-200">{c.companyName || '—'}</dd></div>
                  {c.orgNumber && <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">Org.nr</dt><dd className="text-gray-200">{c.orgNumber}</dd></div>}
                  {c.vatNumber && <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">Momsreg.nr</dt><dd className="text-gray-200">{c.vatNumber}</dd></div>}
                </>
              )}
            </dl>
          </Panel>

          <Panel title="Aktivitet & CRM" subtitle={timeline && timeline.openFollowUps > 0 ? `${timeline.openFollowUps} öppen uppföljning` : 'Logga samtal, möten och e-post'}>
            <CustomerCrm customerId={c.id} entries={timeline?.entries ?? []} />
          </Panel>

          <Panel title={`Orderhistorik (${c.orders.length})`}>
            <DataTable
              columns={[{ label: 'Order' }, { label: 'Datum', className: 'hidden sm:table-cell' }, { label: 'Status' }, { label: 'Belopp', align: 'right' }]}
              isEmpty={c.orders.length === 0}
              empty="Inga ordrar."
            >
              {c.orders.map((o) => (
                <Row key={o.orderNumber}>
                  <td className="px-4 py-2.5"><Link href={`/admin/orders/${o.orderNumber}`} className="font-mono text-white hover:text-primary">{o.orderNumber}</Link></td>
                  <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{o.placedAt ? new Date(o.placedAt).toISOString().slice(0, 10) : '—'}</td>
                  <td className="px-4 py-2.5"><StatusBadge kind="order" status={o.status} /></td>
                  <td className="px-4 py-2.5 text-right text-white"><Money ore={o.totalOre} /></td>
                </Row>
              ))}
            </DataTable>
            <div className="mt-3 flex justify-between text-sm border-t border-border pt-3">
              <span className="text-muted-foreground">Totalt spenderat</span>
              <Money ore={c.totalSpentOre} className="text-white font-bold" />
            </div>
          </Panel>

          <Panel title="Interna anteckningar">
            <CustomerNotes id={c.id} notes={c.adminNotes} />
          </Panel>
        </div>

        <div className="space-y-6">
          {c.type === 'business' && (
            <Panel title="Fakturavillkor">
              {canManage(admin?.role ?? 'support') ? (
                <InvoiceControl id={c.id} enabled={c.invoiceEnabled} termsDays={c.invoiceTermsDays} />
              ) : (
                <p className="text-sm text-gray-300">
                  Fakturaköp: {c.invoiceEnabled ? 'aktiverat' : 'ej aktiverat'}
                  {c.invoiceEnabled && ` · ${c.invoiceTermsDays} dagar netto`}
                </p>
              )}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
