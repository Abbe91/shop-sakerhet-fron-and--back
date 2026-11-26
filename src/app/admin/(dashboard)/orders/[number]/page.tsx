import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAdminUser } from '@/lib/admin/auth';
import { getAdminOrderDetail } from '@/lib/admin/queries';
import OrderActions from '@/components/admin/OrderActions';
import RefundControl from '@/components/admin/RefundControl';
import { CreateInvoiceButton } from '@/components/admin/InvoiceControls';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';
import StatusBadge from '@/components/admin/ui/StatusBadge';
import Money from '@/components/admin/ui/Money';
import { allowedTransitions } from '@/lib/orders/stateMachine';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetail({ params }: { params: { number: string } }) {
  const admin = await getAdminUser();
  const isProduction = admin?.role === 'production';

  const o = await getAdminOrderDetail(params.number);
  if (!o) notFound();

  const configRow = (label: string, value: unknown) =>
    value != null && value !== '' && value !== false ? (
      <div className="flex justify-between py-0.5"><dt className="text-muted-foreground">{label}</dt><dd className="text-gray-200 text-right">{String(value)}</dd></div>
    ) : null;

  const city = (o.deliveryAddress as { city?: string }).city ?? '';

  return (
    <div className="max-w-4xl">
      <Link href={isProduction ? '/admin/production' : '/admin/orders'} className="text-sm text-muted-foreground hover:text-white">← Tillbaka</Link>
      <div className="mt-2">
        <PageHeader
          title={o.orderNumber}
          subtitle={o.placedAt ? `Lagd ${new Date(o.placedAt).toISOString().slice(0, 10)}` : undefined}
          actions={<StatusBadge kind="order" status={o.status} />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-6">
          <Panel title="Konfiguration">
            {o.items.map((i, idx) => (
              <div key={idx} className="mb-4 last:mb-0">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-white font-medium">Modell {i.modelCode} × {i.quantity}</span>
                  {!isProduction && <Money ore={i.lineTotalOre} className="text-white" />}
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
            {!isProduction && (
              <dl className="mt-3 border-t border-border pt-3 text-sm space-y-1">
                <div className="flex justify-between text-muted-foreground"><dt>Delsumma (exkl. moms)</dt><dd><Money ore={o.subtotalOre} /></dd></div>
                {o.shippingOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Frakt</dt><dd><Money ore={o.shippingOre} /></dd></div>}
                {o.installationOre > 0 && <div className="flex justify-between text-muted-foreground"><dt>Montering</dt><dd><Money ore={o.installationOre} /></dd></div>}
                {o.discountOre > 0 && <div className="flex justify-between text-green-300"><dt>Rabatt{o.discountCode ? ` (${o.discountCode})` : ''}</dt><dd>−<Money ore={o.discountOre} /></dd></div>}
                <div className="flex justify-between text-muted-foreground"><dt>Moms</dt><dd><Money ore={o.vatOre} /></dd></div>
                <div className="flex justify-between text-white font-bold"><dt>Totalt (inkl. moms)</dt><dd><Money ore={o.totalOre} /></dd></div>
              </dl>
            )}
          </Panel>

          <Panel title="Historik">
            <ol className="space-y-2 text-sm">
              {o.events.map((e, idx) => (
                <li key={idx} className="flex justify-between gap-3">
                  <span className="text-gray-300">{ORDER_STATUS_LABEL_SV[e.toStatus] ?? e.toStatus}{e.note ? ` — ${e.note}` : ''}</span>
                  <span className="text-muted-foreground whitespace-nowrap text-xs">{new Date(e.createdAt).toLocaleString('sv-SE')}</span>
                </li>
              ))}
            </ol>
          </Panel>

          {o.adminNotes && !isProduction && (
            <Panel title="Interna anteckningar">
              <pre className="text-xs text-gray-300 whitespace-pre-wrap font-sans">{o.adminNotes}</pre>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          {isProduction ? (
            <Panel title="Leverans">
              <div className="text-sm text-gray-300">{o.customer.name}{city ? ` · ${city}` : ''}</div>
              {o.specConfirmedAt && <p className="text-[11px] text-primary mt-2">Mått bekräftade {new Date(o.specConfirmedAt).toLocaleDateString('sv-SE')}</p>}
            </Panel>
          ) : (
            <>
              <Panel title="Kund">
                <div className="space-y-1 text-sm text-gray-300">
                  <div>{o.customer.name}</div>
                  <div className="text-muted-foreground">{o.customer.email}</div>
                  {o.customer.phone && <div className="text-muted-foreground">{o.customer.phone}</div>}
                  {o.customer.company_name && <div className="text-muted-foreground">{o.customer.company_name} {o.customer.org_number}</div>}
                  <div className="text-muted-foreground capitalize">{o.type}</div>
                </div>
                {o.specConfirmedAt && <p className="text-[11px] text-primary mt-2">Mått bekräftade {new Date(o.specConfirmedAt).toLocaleDateString('sv-SE')}</p>}
                {o.payments.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border space-y-1">
                    <h3 className="text-xs uppercase text-muted-foreground">Betalning</h3>
                    {o.payments.map((p, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-gray-300">
                        <span>{p.provider}</span><StatusBadge kind="payment" status={p.status} />
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel title="Åtgärder">
                <OrderActions orderId={o.id} status={o.status} allowed={[...allowedTransitions(o.status)]} />
                <div className="mt-4 pt-4 border-t border-border space-y-3">
                  <CreateInvoiceButton orderId={o.id} />
                  {o.payments.some((p) => p.status === 'succeeded') && <RefundControl orderId={o.id} totalOre={o.totalOre} />}
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
