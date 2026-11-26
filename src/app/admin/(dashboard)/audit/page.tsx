import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { requireRole } from '@/lib/admin/auth';
import { listAuditLog, AUDIT_TABS } from '@/lib/admin/auditLog';
import { changesFrom, formatChangeValue } from '@/lib/admin/auditChanges';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';
import DataTable, { Row } from '@/components/admin/ui/DataTable';

export const dynamic = 'force-dynamic';

const SKIP_KEYS = new Set(['changes']);

function summarize(data: Record<string, unknown> | null): string {
  if (!data) return '';
  return Object.entries(data)
    .filter(([k]) => !SKIP_KEYS.has(k))
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

export default async function AdminAudit({ searchParams }: { searchParams: { tab?: string; q?: string; page?: string } }) {
  await requireRole(['owner', 'admin']);
  const tab = searchParams.tab ?? 'all';
  const q = searchParams.q ?? '';
  const page = Math.max(1, Number(searchParams.page) || 1);
  const { rows, total, pageSize } = await listAuditLog({ tab, q, page });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const qp = (p: Record<string, string | number>) => {
    const sp = new URLSearchParams({ tab, ...(q ? { q } : {}), ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) });
    return `/admin/audit?${sp.toString()}`;
  };

  return (
    <div>
      <PageHeader title="Granskningslogg" subtitle={`${total} loggade händelser — vem gjorde vad och när.`} />

      <div className="mb-4">
        <Tabs items={AUDIT_TABS.map((t) => ({ href: `/admin/audit?tab=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ''}`, label: t.label, active: tab === t.value }))} />
      </div>

      <form className="mb-4" action="/admin/audit">
        <input type="hidden" name="tab" value={tab} />
        <input name="q" defaultValue={q} placeholder="Sök händelse eller objekt-id" className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </form>

      <DataTable
        columns={[{ label: 'Tidpunkt' }, { label: 'Aktör', className: 'hidden md:table-cell' }, { label: 'Händelse' }, { label: 'Objekt', className: 'hidden sm:table-cell' }, { label: 'Detaljer', className: 'hidden lg:table-cell' }]}
        isEmpty={rows.length === 0}
        empty="Inga loggade händelser."
      >
        {rows.map((r) => (
          <Row key={r.id}>
            <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{new Date(r.createdAt).toLocaleString('sv-SE')}</td>
            <td className="px-4 py-2.5 text-gray-300 hidden md:table-cell">{r.actorEmail || r.actorKind}</td>
            <td className="px-4 py-2.5 text-foreground">{r.actionLabel}</td>
            <td className="px-4 py-2.5 hidden sm:table-cell">
              <span className="text-muted-foreground">{r.entityLabel}</span>
              {r.entityId && <span className="ml-1 font-mono text-[11px] text-muted-foreground/70">{r.entityId.length > 14 ? `${r.entityId.slice(0, 8)}…` : r.entityId}</span>}
            </td>
            <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell max-w-[360px]">
              {(() => {
                const changes = changesFrom(r.data);
                if (changes) {
                  return (
                    <ul className="space-y-0.5">
                      {changes.map((c, i) => (
                        <li key={i} className="text-xs">
                          <span className="text-muted-foreground">{c.label}: </span>
                          <span className="text-gray-400">{formatChangeValue(c.before, c.unit, c.suffix)}</span>
                          <span className="text-muted-foreground/60"> → </span>
                          <span className="text-foreground">{formatChangeValue(c.after, c.unit, c.suffix)}</span>
                        </li>
                      ))}
                    </ul>
                  );
                }
                return <span className="truncate block" title={summarize(r.data)}>{summarize(r.data)}</span>;
              })()}
            </td>
          </Row>
        ))}
      </DataTable>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Sida {page} av {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={qp({ page: page - 1 })} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> Föregående</Link>}
            {page < totalPages && <Link href={qp({ page: page + 1 })} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">Nästa <ChevronRight className="w-4 h-4" /></Link>}
          </div>
        </div>
      )}
    </div>
  );
}
