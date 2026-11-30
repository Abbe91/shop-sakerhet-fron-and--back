import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/admin/auth';
import { getWebhookEvent } from '@/lib/admin/integrations';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';
import ReplayWebhookButton from '@/components/admin/ReplayWebhookButton';

export const dynamic = 'force-dynamic';

export default async function WebhookDetail({ params }: { params: { id: string } }) {
  await requireRole(['owner', 'admin']);
  const e = await getWebhookEvent(params.id);
  if (!e) notFound();

  const row = (label: string, value: string) => (
    <div className="flex justify-between py-1 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="text-gray-200 text-right break-all">{value}</dd></div>
  );

  return (
    <div className="max-w-4xl">
      <Link href="/admin/integrations" className="text-sm text-muted-foreground hover:text-white">← Integrationer</Link>
      <div className="mt-2">
        <PageHeader title={e.eventType} subtitle={`${e.provider} · ${new Date(e.createdAt).toLocaleString('sv-SE')}`} actions={<ReplayWebhookButton id={e.id} label="Kör om" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        <Panel title="Detaljer">
          <dl>
            {row('Leverantör', e.provider)}
            {row('Status', e.status)}
            {row('Signatur', e.signatureVerified ? 'Verifierad' : 'Ej verifierad')}
            {row('Idempotensnyckel', e.idempotencyKey || '—')}
            {row('Bearbetad', e.processedAt ? new Date(e.processedAt).toLocaleString('sv-SE') : '—')}
            {e.error ? row('Fel', e.error) : null}
          </dl>
        </Panel>

        <Panel title="Payload">
          <pre className="text-[11px] leading-relaxed text-gray-300 whitespace-pre-wrap break-all max-h-[560px] overflow-auto bg-background/60 rounded-lg p-3">{JSON.stringify(e.payload, null, 2)}</pre>
        </Panel>
      </div>
    </div>
  );
}
