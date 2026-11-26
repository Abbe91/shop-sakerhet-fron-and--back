import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Circle, Dot } from 'lucide-react';
import { Wallet } from 'lucide-react';
import ResumePaymentButton from '@/components/order/ResumePaymentButton';
import { getOrderForTracking } from '@/lib/orders/tracking';
import { ORDER_STATUS_LABEL_SV, pickTimeline } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';

export const metadata: Metadata = { title: 'Din order', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: { number: string };
  searchParams: { email?: string };
}) {
  const email = searchParams.email ?? '';
  const order = email ? await getOrderForTracking(params.number, email) : null;

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
        <h1 className="text-2xl font-black text-white mb-3">Order {params.number}</h1>
        <p className="text-muted-foreground mb-6">
          {email ? 'Vi hittade ingen order med den e-postadressen.' : 'Ange e-postadressen som ordern lades med för att se status.'}
        </p>
        <Link href={`/spara?order=${encodeURIComponent(params.number)}`} className="text-primary hover:underline">Spåra din order →</Link>
      </div>
    );
  }

  const timeline = pickTimeline(order.events.map((e) => e.toStatus));
  const currentIndex = timeline.indexOf(order.status);
  const offPath = currentIndex === -1; // cancelled / refunded / on_hold

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <div className="mb-8">
        <CheckCircle2 className="w-10 h-10 text-primary mb-3" />
        <h1 className="text-3xl font-black text-white mb-1">Tack för din order!</h1>
        <p className="text-muted-foreground">
          Order <span className="text-white font-mono">{order.orderNumber}</span> · status:{' '}
          <span className="text-white">{ORDER_STATUS_LABEL_SV[order.status]}</span>
        </p>
      </div>

      {/* Payment box (only while awaiting payment) */}
      {order.status === 'awaiting_payment' && (
        <section className="rounded-lg border border-primary/30 bg-primary/5 p-6 mb-6">
          <h2 className="font-bold text-white mb-2 flex items-center gap-2"><Wallet className="w-5 h-5 text-primary" /> Betalning</h2>
          {order.paymentProvider === 'stripe' ? (
            <>
              <p className="text-sm text-gray-200 mb-4">Din betalning är inte slutförd. Klicka nedan för att betala med kort, Swish eller Klarna.</p>
              <ResumePaymentButton orderNumber={order.orderNumber} email={email} />
            </>
          ) : order.paymentProvider === 'invoice' ? (
            <p className="text-sm text-gray-200">En faktura skickas till din e-post/adress med avtalade betalningsvillkor. Produktionen startar enligt överenskommelse.</p>
          ) : (
            <p className="text-sm text-gray-200">Betalningsinstruktioner har skickats till din e-post. Produktionen startar när betalningen registrerats.</p>
          )}
        </section>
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

      {/* Items */}
      <section className="rounded-lg border border-border bg-card p-6 mb-6">
        <h2 className="font-bold text-white mb-4">Beställning</h2>
        <ul className="divide-y divide-border">
          {order.items.map((i, idx) => (
            <li key={idx} className="py-3 flex justify-between text-sm">
              <span className="text-gray-300">
                Modell {i.modelCode} · {String(i.config.widthMm)}×{String(i.config.heightMm)} mm · {String(i.config.thicknessMm)} mm × {i.quantity}
              </span>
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

      <p className="text-sm text-muted-foreground">
        Vi tar fram en produktionsritning som du får godkänna innan tillverkning och betalning. Leverans ca 4 veckor.
      </p>
    </div>
  );
}
