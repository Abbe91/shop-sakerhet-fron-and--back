import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAdminOrderDetail } from '@/lib/admin/queries';
import OrderActions from '@/components/admin/OrderActions';
import { allowedTransitions } from '@/lib/orders/stateMachine';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetail({ params }: { params: { number: string } }) {
  const o = await getAdminOrderDetail(params.number);
  if (!o) notFound();

  const configRow = (label: string, value: unknown) =>
    value != null && value !== '' && value !== false ? (
      <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">{label}</dt><dd className="text-gray-200 text-right">{String(value)}</dd></div>
    ) : null;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/orders" className="text-sm text-muted-foreground hover:text-white">← Ordrar</Link>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 mb-6">
        <h1 className="text-2xl font-black text-white">{o.orderNumber}</h1>
        <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-sm text-white">{ORDER_STATUS_LABEL_SV[o.status]}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Konfiguration</h2>
            {o.items.map((i, idx) => (
              <div key={idx} className="mb-4 last:mb-0">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-white font-medium">Modell {i.modelCode} × {i.quantity}</span>
                  <span className="text-white">{formatKronor(i.lineTotalOre)}</span>
                </div>
                <dl className="text-xs rounded-md bg-background/50 p-3 space-y-0.5">
                  {configRow('Mått', `${String(i.config.widthMm)}×${String(i.config.heightMm)} mm`)}
                  {configRow('Godstjocklek', `${String(i.config.thicknessMm)} mm`)}
                  {configRow('Öppningsbart', i.config.openable ? 'Ja' : null)}
                  {configRow('Gångjärnssida', i.config.hingeSide)}
                  {configRow('Öppningsriktning', i.config.openingDirection)}
                  {configRow('Lås', i.config.lockType)}
                  {configRow('Montering', i.config.mounting)}
                  {configRow('Placering', i.config.placement)}
                  {configRow('Väggmaterial', i.config.wallMaterial)}
                  {configRow('Skruvhål', i.config.screwHoleMm ? `Ø${String(i.config.screwHoleMm)}` : null)}
                  {configRow('Yta', i.config.surface)}
                  {configRow('RAL', i.config.ralCode)}
                  {configRow('Extra rostskydd', i.config.extraRustProtection ? 'Ja' : null)}
                </dl>
              </div>
            ))}
            <dl className="mt-3 border-t border-border pt-3 text-sm space-y-1">
              <div className="flex justify-between text-muted-foreground"><dt>Delsumma (exkl. moms)</dt><dd>{formatKronor(o.subtotalOre)}</dd></div>
              {o.shippingOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Frakt</dt><dd>{formatKronor(o.shippingOre)}</dd></div>}
              {o.installationOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Montering</dt><dd>{formatKronor(o.installationOre)}</dd></div>}
              <div className="flex justify-between text-muted-foreground"><dt>Moms</dt><dd>{formatKronor(o.vatOre)}</dd></div>
              <div className="flex justify-between text-white font-bold"><dt>Totalt (inkl. moms)</dt><dd>{formatKronor(o.totalOre)}</dd></div>
            </dl>
          </section>

          {/* Timeline */}
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Historik</h2>
            <ol className="space-y-2 text-sm">
              {o.events.map((e, idx) => (
                <li key={idx} className="flex justify-between gap-3">
                  <span className="text-gray-300">{ORDER_STATUS_LABEL_SV[e.toStatus] ?? e.toStatus}{e.note ? ` — ${e.note}` : ''}</span>
                  <span className="text-muted-foreground whitespace-nowrap text-xs">{new Date(e.createdAt).toLocaleString('sv-SE')}</span>
                </li>
              ))}
            </ol>
          </section>

          {o.adminNotes && (
            <section className="rounded-lg border border-border bg-card p-5">
              <h2 className="font-bold text-white mb-2">Interna anteckningar</h2>
              <pre className="text-xs text-gray-300 whitespace-pre-wrap font-sans">{o.adminNotes}</pre>
            </section>
          )}
        </div>

        {/* Sidebar: customer + actions */}
        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-card p-5 text-sm">
            <h2 className="font-bold text-white mb-3">Kund</h2>
            <div className="space-y-1 text-gray-300">
              <div>{o.customer.name}</div>
              <div className="text-muted-foreground">{o.customer.email}</div>
              {o.customer.phone && <div className="text-muted-foreground">{o.customer.phone}</div>}
              {o.customer.company_name && <div className="text-muted-foreground">{o.customer.company_name} {o.customer.org_number}</div>}
              <div className="text-muted-foreground capitalize">{o.type}</div>
            </div>
            {o.specConfirmedAt && <p className="text-[11px] text-primary mt-2">Mått bekräftade {new Date(o.specConfirmedAt).toLocaleDateString('sv-SE')}</p>}
            {o.payments.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border">
                <h3 className="text-xs uppercase text-muted-foreground mb-1">Betalning</h3>
                {o.payments.map((p, i) => <div key={i} className="text-xs text-gray-300">{p.provider} · {p.status} · {formatKronor(p.amountOre)}</div>)}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-3">Åtgärder</h2>
            <OrderActions orderId={o.id} status={o.status} allowed={[...allowedTransitions(o.status)]} />
          </section>
        </div>
      </div>
    </div>
  );
}
