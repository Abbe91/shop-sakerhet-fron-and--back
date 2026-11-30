import Link from 'next/link';
import {
  TrendingUp, Package, MessageSquare, Factory, AlertCircle,
  CreditCard, Truck, XCircle, ArrowRight,
} from 'lucide-react';
import { getDashboardData } from '@/lib/admin/dashboard';
import { getUpcomingReminders } from '@/lib/admin/occasions';
import CreateDraftButton from '@/components/admin/CreateDraftButton';
import PageHeader from '@/components/admin/ui/PageHeader';
import StatCard from '@/components/admin/ui/StatCard';
import Panel from '@/components/admin/ui/Panel';
import ActivityList, { type ActivityEntry } from '@/components/admin/ui/ActivityList';
import ProgressRow from '@/components/admin/ui/Progress';
import { formatKronor } from '@/lib/money';

export const dynamic = 'force-dynamic';

const ACTIVITY_ICON = { order: Package, payment: CreditCard, production: Factory, shipping: Truck, quote: MessageSquare, cancel: XCircle } as const;

export default async function AdminOverview() {
  const d = await getDashboardData();
  const reminders = await getUpcomingReminders();

  const activity: ActivityEntry[] = d.activity.map((a) => ({
    icon: ACTIVITY_ICON[a.kind], color: a.color, title: a.title, subtitle: a.subtitle, at: a.at,
  }));

  const leadCtx = `${d.newConsultations} rådgivning · ${d.newQuotes} offert`;
  const prodCtx = d.nearestDeadline ? `Närmaste deadline ${d.nearestDeadline}` : 'Inga pågående';

  return (
    <div>
      <PageHeader title="Översikt" subtitle="Välkommen tillbaka, Abbe — här är läget idag." />

      {reminders.length > 0 && (
        <div className="mb-6 space-y-2">
          {reminders.slice(0, 2).map((r) => (
            <div key={r.key} className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
              <span className="text-sm text-amber-100 flex-1"><strong>{r.name}</strong> om {r.daysUntil === 0 ? 'idag' : `${r.daysUntil} dagar`} ({r.date}) — dags att skapa en kampanj?</span>
              <CreateDraftButton occasionKey={r.key} />
            </div>
          ))}
        </div>
      )}

      {d.bankgiroMissing && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Bankgiro saknas i Inställningar. Manuella betalningsförfrågningar (bank/Swish) visar inga betalningsuppgifter förrän det är ifyllt.</span>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          icon={TrendingUp} color="blue"
          label="Försäljning denna månad" value={formatKronor(d.salesThisMonthOre)} context="inkl. moms · betalda ordrar"
          delta={d.salesDeltaPct != null ? { text: `${Math.abs(d.salesDeltaPct)}%`, positive: d.salesDeltaPct >= 0 } : undefined}
        />
        <StatCard
          icon={Package} color="green"
          label="Ordrar att hantera" value={String(d.ordersToHandle)} context="att betala / i produktion / att skicka"
          delta={d.ordersTodayDelta !== 0 ? { text: `${Math.abs(d.ordersTodayDelta)} mot igår`, positive: d.ordersTodayDelta >= 0 } : undefined}
        />
        <StatCard
          icon={MessageSquare} color="purple"
          label="Nya rådgivningar/offerter" value={String(d.newLeadsThisWeek)} context={`denna vecka · ${leadCtx}`}
        />
        <StatCard
          icon={Factory} color="amber"
          label="I produktion" value={String(d.inProduction)} context={prodCtx}
        />
      </div>

      {/* Activity + quick stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2">
          <Panel title="Senaste aktivitet" actions={<Link href="/admin/orders" className="text-sm text-primary hover:underline inline-flex items-center gap-1">Visa alla <ArrowRight className="w-3.5 h-3.5" /></Link>}>
            <ActivityList items={activity} />
          </Panel>
        </div>

        <Panel title="Snabbstatistik">
          <div className="space-y-4">
            <ProgressRow label="Andel betalda ordrar" valueText={`${Math.round(d.paidSharePct)}%`} percent={d.paidSharePct} color="green" />
            <ProgressRow label="Produktion i tid" valueText={`${Math.round(d.inTimeSharePct)}%`} percent={d.inTimeSharePct} color="blue" />
            <ProgressRow label="Andel företagskunder" valueText={`${Math.round(d.b2bSharePct)}%`} percent={d.b2bSharePct} color="purple" />
            <div className="pt-3 border-t border-border flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Genomsnittligt ordervärde</span>
              <span className="text-foreground font-bold">{formatKronor(d.avgOrderValueOre)}</span>
            </div>
          </div>
        </Panel>
      </div>

      {/* Top models */}
      <Panel title="Mest sålda modeller" subtitle="Andel av intäkt" actions={<Link href="/admin/pricing" className="text-sm text-primary hover:underline">Modeller →</Link>}>
        {d.topModels.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen försäljning än.</p>
        ) : (
          <ul className="space-y-3">
            {d.topModels.map((m, i) => (
              <li key={m.code} className="flex items-center gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-bold text-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-foreground font-medium">Modell {m.code}</span>
                    <span className="text-muted-foreground">{formatKronor(m.revenueOre)} · {m.units} st</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, Math.round(m.sharePct))}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
