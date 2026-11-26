import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { CheckCircle2, Circle, Dot, FileText, Wallet, Download } from 'lucide-react';
import ApprovalPanel from '@/components/account/ApprovalPanel';
import ResumePaymentButton from '@/components/order/ResumePaymentButton';
import { getSessionUser, getMyOrderDetail } from '@/lib/account/queries';
import { ORDER_STATUS_LABEL_SV, pickTimeline } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';

export const metadata: Metadata = { title: 'Order', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AccountOrderPage({ params }: { params: { number: string } }) {
  const user = await getSessionUser();
  if (!user) redirect('/konto/logga-in');

  const order = await getMyOrderDetail(params.number, user.email);
  if (!order) notFound();

  const timeline = pickTimeline(order.events.map((e) => e.toStatus));
  const currentIndex = timeline.indexOf(order.status);
  const offPath = currentIndex === -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <Link href="/konto" className="text-sm text-muted-foreground hover:text-white transition-colors">← Mina ordrar</Link>
      <h1 className="text-3xl font-black text-white mt-4 mb-1">Order {order.orderNumber}</h1>
      <p className="text-muted-foreground mb-8">Status: <span className="text-white">{ORDER_STATUS_LABEL_SV[order.status]}</span></p>

      {/* Drawing approval */}
      {order.status === 'awaiting_customer_approval' && order.drawing && (
        <div className="mb-6"><ApprovalPanel orderNumber={order.orderNumber} signedUrl={order.drawing.signedUrl} /></div>
      )}

      {/* Payment */}
      {order.status === 'awaiting_payment' && (
        <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-5">
          <h3 className="font-bold text-white mb-2 flex items-center gap-2"><Wallet className="w-5 h-5 text-primary" /> Betalning</h3>
          {order.paymentProvider === 'stripe' ? (
            <>
              <p className="text-sm text-gray-200 mb-3">Din betalning är inte slutförd. Betala med kort, Swish eller Klarna.</p>
              <ResumePaymentButton orderNumber={order.orderNumber} email={user.email} />
            </>
          ) : order.paymentInstructions ? (
            <p className="text-sm text-gray-200">{order.paymentInstructions}</p>
          ) : null}
        </div>
      )}

      {/* Drawing status (non-approval states) */}
      {order.drawing && order.status !== 'awaiting_customer_approval' && (
        <div className="mb-6 rounded-lg border border-border bg-card p-5 flex items-center justify-between">
          <span className="text-sm text-gray-300 flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Ritning v{order.drawing.version} · {order.drawing.status}</span>
          {order.drawing.signedUrl && <a href={order.drawing.signedUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">Visa</a>}
        </div>
      )}

      {/* Timeline */}
      <section className="rounded-lg border border-border bg-card p-6 mb-6">
        <h2 className="font-bold text-white mb-4">Status</h2>
        {offPath ? (
          <p className="text-sm text-gray-300">Nuvarande status: <strong className="text-white">{ORDER_STATUS_LABEL_SV[order.status]}</strong></p>
        ) : (
          <ol className="space-y-3">
            {timeline.map((s, i) => {
              const done = i < currentIndex;
              const current = i === currentIndex;
              return (
                <li key={s} className="flex items-center gap-3 text-sm">
                  {done ? <CheckCircle2 className="w-4 h-4 text-primary" /> : current ? <Dot className="w-5 h-5 text-primary" /> : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                  <span className={current ? 'text-white font-medium' : done ? 'text-gray-300' : 'text-muted-foreground/60'}>{ORDER_STATUS_LABEL_SV[s]}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Items + totals */}
      <section className="rounded-lg border border-border bg-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-white">Beställning</h2>
          <a href={`/konto/order/${order.orderNumber}/kvitto`} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
            <Download className="w-4 h-4" /> Kvitto (PDF)
          </a>
        </div>
        <ul className="divide-y divide-border">
          {order.items.map((i, idx) => (
            <li key={idx} className="py-3 flex justify-between text-sm">
              <span className="text-gray-300">Modell {i.modelCode} · {String(i.config.widthMm)}×{String(i.config.heightMm)} mm · {String(i.config.thicknessMm)} mm × {i.quantity}</span>
              <span className="text-white">{formatKronor(i.lineTotalOre)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1.5 text-sm border-t border-border pt-4">
          <div className="flex justify-between text-muted-foreground"><dt>Delsumma (exkl. moms)</dt><dd>{formatKronor(order.subtotalOre)}</dd></div>
          {order.shippingOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Frakt (exkl. moms)</dt><dd>{formatKronor(order.shippingOre)}</dd></div>}
          {order.installationOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Montering (exkl. moms)</dt><dd>{formatKronor(order.installationOre)}</dd></div>}
          {order.discountOre > 0 && <div className="flex justify-between text-green-300"><dt>Rabatt{order.discountCode ? ` (${order.discountCode})` : ''} (exkl. moms)</dt><dd>−{formatKronor(order.discountOre)}</dd></div>}
          <div className="flex justify-between text-muted-foreground"><dt>Moms</dt><dd>{formatKronor(order.vatOre)}</dd></div>
          <div className="flex justify-between text-white font-bold pt-1.5 border-t border-border"><dt>Totalt (inkl. moms)</dt><dd>{formatKronor(order.totalOre)}</dd></div>
        </dl>
      </section>
    </div>
  );
}
