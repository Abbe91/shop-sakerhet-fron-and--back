import Link from 'next/link';
import { ChevronLeft, ChevronRight, CreditCard, Mail, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { requireRole } from '@/lib/admin/auth';
import { listWebhookEvents, getIntegrationStatus } from '@/lib/admin/integrations';
import PageHeader from '@/components/admin/ui/PageHeader';
import Panel from '@/components/admin/ui/Panel';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import ReplayWebhookButton from '@/components/admin/ReplayWebhookButton';

export const dynamic = 'force-dynamic';

const field = 'rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const STATUS: Record<string, string> = {
  received: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  processed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-red-500/15 text-red-300 border-red-500/30',
  ignored: 'bg-white/10 text-gray-300 border-white/15',
};
const STATUS_LABEL: Record<string, string> = { received: 'Mottagen', processed: 'Bearbetad', failed: 'Misslyckad', ignored: 'Ignorerad' };

function StatusChip({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${on ? 'text-emerald-300' : 'text-muted-foreground'}`}>
      {on ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />} {label}
    </span>
  );
}

export default async function AdminIntegrations({ searchParams }: { searchParams: { provider?: string; status?: string; q?: string; page?: string } }) {
  await requireRole(['owner', 'admin']);
  const provider = searchParams.provider ?? 'all';
  const status = searchParams.status ?? 'all';
  const q = searchParams.q ?? '';
  const page = Math.max(1, Number(searchParams.page) || 1);
  const [{ rows, total, pageSize }, s] = await Promise.all([listWebhookEvents({ provider, status, q, page }), getIntegrationStatus()]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const qp = (p: number) => `/admin/integrations?${new URLSearchParams({ provider, status, ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div>
      <PageHeader title="Integrationer" subtitle="Betal- och e-postleverantörer samt webhook-logg med möjlighet att köra om händelser." />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Panel title="Stripe">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2"><CreditCard className="w-4 h-4 text-sky-300" /> Betalningar {s.stripe.testMode && <span className="rounded-full bg-amber-500/15 text-amber-300 px-2 py-0.5 text-[10px]">TESTLÄGE</span>}</div>
          <div className="space-y-1"><StatusChip on={s.stripe.configured} label="API-nyckel" /><br /><StatusChip on={s.stripe.webhook} label="Webhook-signering" /></div>
        </Panel>
        <Panel title="Resend">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2"><Mail className="w-4 h-4 text-violet-300" /> E-post</div>
          <div className="space-y-1"><StatusChip on={s.resend.configured} label="API-nyckel" /><br /><StatusChip on={s.resend.webhook} label="Webhook-signering" /></div>
          {!s.resend.configured && <p className="text-[11px] text-muted-foreground mt-2">Dev-läge: e-post loggas, skickas inte.</p>}
        </Panel>
        <Panel title="Schemaläggning">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2"><Clock className="w-4 h-4 text-emerald-300" /> Kampanj-cron</div>
          <StatusChip on={s.cron.configured} label="CRON_SECRET + schemaläggare" />
          <div className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground">Webhooks: {s.counts.total} totalt · {s.counts.processed} bearbetade · {s.counts.failed} misslyckade</div>
        </Panel>
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/integrations">
        <input name="q" defaultValue={q} placeholder="Sök händelsetyp / id" className={`${field} min-w-[200px]`} />
        <select name="provider" defaultValue={provider} className={field}><option value="all">Alla leverantörer</option><option value="stripe">Stripe</option><option value="resend">Resend</option></select>
        <select name="status" defaultValue={status} className={field}><option value="all">Alla statusar</option><option value="received">Mottagen</option><option value="processed">Bearbetad</option><option value="failed">Misslyckad</option><option value="ignored">Ignorerad</option></select>
        <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">Filtrera</button>
      </form>

      <DataTable
        columns={[{ label: 'Tidpunkt' }, { label: 'Leverantör', className: 'hidden sm:table-cell' }, { label: 'Händelse' }, { label: 'Signatur', align: 'right', className: 'hidden lg:table-cell' }, { label: 'Status' }, { label: '', align: 'right' }]}
        isEmpty={rows.length === 0}
        empty="Inga webhook-händelser."
      >
        {rows.map((e) => (
          <Row key={e.id}>
            <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{new Date(e.createdAt).toLocaleString('sv-SE')}</td>
            <td className="px-4 py-2.5 text-gray-300 hidden sm:table-cell capitalize">{e.provider}</td>
            <td className="px-4 py-2.5"><Link href={`/admin/integrations/${e.id}`} className="font-mono text-xs text-white hover:text-primary">{e.eventType}</Link>{e.error && <span className="ml-2 text-[11px] text-red-400">{e.error.slice(0, 40)}</span>}</td>
            <td className="px-4 py-2.5 text-right hidden lg:table-cell">{e.signatureVerified ? <CheckCircle2 className="w-4 h-4 text-emerald-400 inline" /> : <XCircle className="w-4 h-4 text-muted-foreground inline" />}</td>
            <td className="px-4 py-2.5"><span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS[e.status] ?? STATUS.ignored}`}>{STATUS_LABEL[e.status] ?? e.status}</span></td>
            <td className="px-4 py-2.5 text-right"><ReplayWebhookButton id={e.id} label="Kör om" /></td>
          </Row>
        ))}
      </DataTable>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Sida {page} av {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={qp(page - 1)} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Föregående</Link>}
            {page < totalPages && <Link href={qp(page + 1)} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">Nästa <ChevronRight className="w-4 h-4" /></Link>}
          </div>
        </div>
      )}
    </div>
  );
}
