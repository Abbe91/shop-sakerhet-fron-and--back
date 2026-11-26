import Link from 'next/link';
import { Download, FileText } from 'lucide-react';
import { listInvoices, listPayments } from '@/lib/admin/invoices';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';
import { Button } from '@/components/ui/button';
import RefundControl from '@/components/admin/RefundControl';
import { InvoiceStatusControl } from '@/components/admin/InvoiceControls';

export const dynamic = 'force-dynamic';

export default async function AdminInvoices({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = searchParams.tab === 'payments' ? 'payments' : 'invoices';
  const [invoices, payments] = await Promise.all([listInvoices(), listPayments()]);

  return (
    <div>
      <PageHeader
        title="Fakturor & betalningar"
        actions={tab === 'invoices' ? (
          <Button asChild variant="outline" size="sm"><a href="/admin/invoices/export"><Download className="w-4 h-4" /> Exportera CSV</a></Button>
        ) : undefined}
      />

      <div className="mb-4">
        <Tabs items={[
          { href: '/admin/invoices?tab=invoices', label: 'Fakturor', active: tab === 'invoices' },
          { href: '/admin/invoices?tab=payments', label: 'Betalningar', active: tab === 'payments' },
        ]} />
      </div>

      {tab === 'invoices' ? (
        <DataTable
          columns={[{ label: 'Fakturanr' }, { label: 'Order', className: 'hidden sm:table-cell' }, { label: 'Förfallo', className: 'hidden md:table-cell' }, { label: 'Status' }, { label: 'Belopp', align: 'right' }, { label: '', align: 'right' }]}
          isEmpty={invoices.length === 0}
          empty="Inga fakturor. Skapa en faktura från en order."
        >
          {invoices.map((i) => (
            <Row key={i.id}>
              <td className="px-4 py-2.5 font-mono text-white">{i.invoiceNumber}</td>
              <td className="px-4 py-2.5 hidden sm:table-cell"><Link href={`/admin/orders/${i.orderNumber}`} className="text-gray-300 hover:text-primary font-mono">{i.orderNumber}</Link></td>
              <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{i.dueDate ?? '—'}</td>
              <td className="px-4 py-2.5"><span className="text-gray-300">{i.status}</span></td>
              <td className="px-4 py-2.5 text-right text-white"><Money ore={i.amountTotalOre} /></td>
              <td className="px-4 py-2.5">
                <div className="flex items-center justify-end gap-2">
                  <a href={`/admin/invoices/${i.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1 text-xs"><FileText className="w-3.5 h-3.5" /> PDF</a>
                  <InvoiceStatusControl id={i.id} status={i.status} />
                </div>
              </td>
            </Row>
          ))}
        </DataTable>
      ) : (
        <DataTable
          columns={[{ label: 'Order' }, { label: 'Leverantör', className: 'hidden sm:table-cell' }, { label: 'Status' }, { label: 'Datum', className: 'hidden md:table-cell' }, { label: 'Belopp', align: 'right' }, { label: '', align: 'right' }]}
          isEmpty={payments.length === 0}
          empty="Inga betalningar."
        >
          {payments.map((p) => (
            <Row key={p.id}>
              <td className="px-4 py-2.5"><Link href={`/admin/orders/${p.orderNumber}`} className="font-mono text-white hover:text-primary">{p.orderNumber}</Link></td>
              <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{p.provider}</td>
              <td className="px-4 py-2.5"><StatusBadge kind="payment" status={p.status} /></td>
              <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{new Date(p.createdAt).toISOString().slice(0, 10)}</td>
              <td className="px-4 py-2.5 text-right text-white"><Money ore={p.amountOre} /></td>
              <td className="px-4 py-2.5 text-right">{p.status === 'succeeded' && <RefundControl orderId={p.orderId} totalOre={p.amountOre} compact />}</td>
            </Row>
          ))}
        </DataTable>
      )}
    </div>
  );
}
