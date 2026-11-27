import Link from 'next/link';
import { Download, FileText, ExternalLink, Wallet, AlertCircle, CalendarClock, RotateCcw } from 'lucide-react';
import { listBillingDocuments, getBillingSummary, listPaymentAttempts } from '@/lib/admin/billing';
import { billingStatusLabel, type BillingStatus } from '@/lib/billing/billingStatus';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import StatCard from '@/components/admin/ui/StatCard';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';
import { formatKronor } from '@/lib/money';
import { Button } from '@/components/ui/button';
import RefundControl from '@/components/admin/RefundControl';
import { BillingToolbar, PaymentSyncButton } from '@/components/admin/BillingControls';

export const dynamic = 'force-dynamic';

const field = 'rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const STATUS_HUE: Record<BillingStatus, string> = {
  paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unpaid: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  overdue: 'bg-red-500/15 text-red-300 border-red-500/30',
  refunded: 'bg-white/10 text-gray-300 border-white/15',
  partial: 'bg-white/10 text-gray-300 border-white/15',
};
function BillingStatusBadge({ status }: { status: BillingStatus }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_HUE[status]}`}>{billingStatusLabel(status)}</span>;
}

export default async function AdminInvoices({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const tab = searchParams.tab === 'payments' ? 'payments' : 'invoices';
  const f = { status: searchParams.status ?? 'all', method: searchParams.method ?? 'all', type: searchParams.type ?? 'all', from: searchParams.from, to: searchParams.to, q: searchParams.q };

  const [summary, docs, payments] = await Promise.all([
    getBillingSummary(),
    tab === 'invoices' ? listBillingDocuments(f) : Promise.resolve([]),
    tab === 'payments' ? listPaymentAttempts() : Promise.resolve([]),
  ]);

  const periodQS = new URLSearchParams({ ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}) }).toString();

  return (
    <div>
      <PageHeader title="Fakturor & betalningar" subtitle="Alla kvitton och fakturor, betalningar och återbetalningar." actions={<BillingToolbar />} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Wallet} color="green" label="Betalt denna månad" value={formatKronor(summary.paidThisMonthOre)} />
        <StatCard icon={AlertCircle} color="amber" label="Obetalt" value={formatKronor(summary.unpaidOre)} />
        <StatCard icon={CalendarClock} color="red" label="Förfallet" value={formatKronor(summary.overdueOre)} />
        <StatCard icon={RotateCcw} color="purple" label="Återbetalt" value={formatKronor(summary.refundedOre)} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs items={[
          { href: '/admin/invoices?tab=invoices', label: 'Fakturor & kvitton', active: tab === 'invoices' },
          { href: '/admin/invoices?tab=payments', label: 'Betalningar', active: tab === 'payments' },
        ]} />
        {tab === 'invoices' && (
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm"><a href={`/admin/invoices/export?${periodQS}`}><Download className="w-4 h-4" /> CSV</a></Button>
            <Button asChild variant="outline" size="sm"><a href={`/admin/invoices/sie4?${periodQS}`}><Download className="w-4 h-4" /> SIE4</a></Button>
          </div>
        )}
      </div>

      {tab === 'invoices' ? (
        <>
          <form className="mb-4 flex flex-wrap gap-2" action="/admin/invoices">
            <input type="hidden" name="tab" value="invoices" />
            <input name="q" defaultValue={f.q} placeholder="Sök kund, order, fakturanr" className={`${field} min-w-[200px]`} />
            <select name="status" defaultValue={f.status} className={field}>
              <option value="all">Alla statusar</option><option value="unpaid">Obetald</option><option value="paid">Betald</option><option value="overdue">Förfallen</option><option value="refunded">Återbetald</option><option value="partial">Delvis återbetald</option>
            </select>
            <select name="method" defaultValue={f.method} className={field}>
              <option value="all">Alla betalsätt</option><option value="card">Kort</option><option value="klarna">Klarna</option><option value="swish">Swish</option><option value="bankgiro">Bankgiro</option><option value="invoice">Faktura 30 dagar</option>
            </select>
            <select name="type" defaultValue={f.type} className={field}>
              <option value="all">Alla kunder</option><option value="private">Privat</option><option value="business">Företag</option>
            </select>
            <input type="date" name="from" defaultValue={f.from} className={field} />
            <input type="date" name="to" defaultValue={f.to} className={field} />
            <Button type="submit" variant="outline" size="sm">Filtrera</Button>
          </form>

          <DataTable
            columns={[{ label: 'Nr' }, { label: 'Order', className: 'hidden sm:table-cell' }, { label: 'Kund' }, { label: 'Datum', className: 'hidden lg:table-cell' }, { label: 'Betalsätt', className: 'hidden md:table-cell' }, { label: 'Status' }, { label: 'Moms', align: 'right', className: 'hidden lg:table-cell' }, { label: 'Totalt', align: 'right' }, { label: '', align: 'right' }]}
            isEmpty={docs.length === 0}
            empty="Inga dokument matchar. Klicka Backfilla dokument om äldre ordrar saknar kvitto/faktura."
          >
            {docs.map((d) => (
              <Row key={d.id}>
                <td className="px-4 py-2.5 font-mono text-white whitespace-nowrap">{d.invoiceNumber}<span className="ml-1 text-[10px] text-muted-foreground">{d.kind === 'invoice' ? 'Faktura' : 'Kvitto'}</span></td>
                <td className="px-4 py-2.5 hidden sm:table-cell"><Link href={`/admin/orders/${d.orderNumber}`} className="text-gray-300 hover:text-primary font-mono">{d.orderNumber}</Link></td>
                <td className="px-4 py-2.5 text-gray-300">{d.customerName || '—'}</td>
                <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">{d.createdAt.slice(0, 10)}{d.paidAt ? ` · betald ${d.paidAt.slice(0, 10)}` : d.dueDate ? ` · förfaller ${d.dueDate}` : ''}</td>
                <td className="px-4 py-2.5 text-gray-300 hidden md:table-cell">{d.methodLabel}</td>
                <td className="px-4 py-2.5"><BillingStatusBadge status={d.status} /></td>
                <td className="px-4 py-2.5 text-right text-muted-foreground hidden lg:table-cell"><Money ore={d.vatOre} /></td>
                <td className="px-4 py-2.5 text-right text-white"><Money ore={d.totalOre} /></td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {d.stripeUrl && <a href={d.stripeUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary" title="Öppna i Stripe"><ExternalLink className="w-3.5 h-3.5" /></a>}
                    <a href={`/admin/invoices/${d.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1 text-xs"><FileText className="w-3.5 h-3.5" /> PDF</a>
                  </div>
                </td>
              </Row>
            ))}
          </DataTable>
        </>
      ) : (
        <DataTable
          columns={[{ label: 'Order' }, { label: 'Betalsätt', className: 'hidden sm:table-cell' }, { label: 'Status' }, { label: 'Datum', className: 'hidden md:table-cell' }, { label: 'Avgift', align: 'right', className: 'hidden lg:table-cell' }, { label: 'Belopp', align: 'right' }, { label: '', align: 'right' }]}
          isEmpty={payments.length === 0}
          empty="Inga betalningar."
        >
          {payments.map((p) => (
            <Row key={p.id}>
              <td className="px-4 py-2.5"><Link href={`/admin/orders/${p.orderNumber}`} className="font-mono text-white hover:text-primary">{p.orderNumber}</Link><div className="text-[11px] text-muted-foreground">{p.provider}</div></td>
              <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell">{p.methodLabel}</td>
              <td className="px-4 py-2.5"><StatusBadge kind="payment" status={p.status} /></td>
              <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{p.createdAt.slice(0, 10)}</td>
              <td className="px-4 py-2.5 text-right text-muted-foreground hidden lg:table-cell">{p.feeOre > 0 ? <Money ore={p.feeOre} /> : '—'}</td>
              <td className="px-4 py-2.5 text-right text-white"><Money ore={p.amountOre} /></td>
              <td className="px-4 py-2.5 text-right">
                <div className="flex items-center justify-end gap-1.5">
                  {p.stripeUrl && <a href={p.stripeUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary" title="Öppna i Stripe"><ExternalLink className="w-3.5 h-3.5" /></a>}
                  {p.provider === 'stripe' && p.status === 'pending' && <PaymentSyncButton orderId={p.orderId} />}
                  {p.status === 'succeeded' && <RefundControl orderId={p.orderId} totalOre={p.amountOre} compact />}
                </div>
              </td>
            </Row>
          ))}
        </DataTable>
      )}
    </div>
  );
}
