import { listTemplates, listEmailLog } from '@/lib/admin/email';
import EmailTemplateEditor from '@/components/admin/EmailTemplateEditor';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import Panel from '@/components/admin/ui/Panel';
import DataTable, { Row } from '@/components/admin/ui/DataTable';

export const dynamic = 'force-dynamic';

export default async function AdminEmail({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = searchParams.tab === 'log' ? 'log' : 'templates';
  const [templates, log] = await Promise.all([listTemplates(), tab === 'log' ? listEmailLog() : Promise.resolve([])]);

  return (
    <div className="max-w-5xl">
      <PageHeader title="E-post" subtitle="Svenska e-postmallar med förhandsvisning och testutskick, samt utskickslogg." />

      <div className="mb-4">
        <Tabs items={[
          { href: '/admin/email?tab=templates', label: 'Mallar', active: tab === 'templates' },
          { href: '/admin/email?tab=log', label: 'Utskickslogg', active: tab === 'log' },
        ]} />
      </div>

      {tab === 'templates' ? (
        <EmailTemplateEditor templates={templates} />
      ) : (
        <Panel title="Utskickslogg" subtitle="Senaste 100 utskick. E-post skickas via Resend när konfigurerat, annars loggas den i utvecklingsläge.">
          <DataTable
            columns={[{ label: 'Tidpunkt' }, { label: 'Mottagare' }, { label: 'Ämne', className: 'hidden md:table-cell' }, { label: 'Mall', className: 'hidden sm:table-cell' }, { label: 'Status', align: 'right' }]}
            isEmpty={log.length === 0}
            empty="Inga utskick loggade än."
          >
            {log.map((m) => (
              <Row key={m.id}>
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{new Date(m.createdAt).toLocaleString('sv-SE')}</td>
                <td className="px-4 py-2.5 text-gray-300">{m.toEmail}</td>
                <td className="px-4 py-2.5 text-gray-300 hidden md:table-cell truncate max-w-[280px]">{m.subject}</td>
                <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell font-mono text-xs">{m.templateKey || '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  {m.provider === 'dev' ? (
                    <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium bg-amber-500/15 text-amber-300 border-amber-500/30" title="Dev-läge: e-post loggas men skickas inte (ingen RESEND_API_KEY).">
                      Dev – ej skickat
                    </span>
                  ) : (
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${m.status === 'sent' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-red-500/15 text-red-300 border-red-500/30'}`} title={m.error || undefined}>
                      {m.status === 'sent' ? 'Skickad' : 'Misslyckad'}
                    </span>
                  )}
                </td>
              </Row>
            ))}
          </DataTable>
        </Panel>
      )}
    </div>
  );
}
