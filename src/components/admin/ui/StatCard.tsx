import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

type Color = 'blue' | 'green' | 'purple' | 'amber' | 'red';

const TILE: Record<Color, string> = {
  blue: 'bg-sky-500/15 text-sky-300',
  green: 'bg-emerald-500/15 text-emerald-300',
  purple: 'bg-violet-500/15 text-violet-300',
  amber: 'bg-amber-500/15 text-amber-300',
  red: 'bg-primary/15 text-primary',
};

/**
 * Dashboard stat card: colored icon tile top-left, optional trend arrow top-right,
 * big value, label, and an optional delta line (green up / red down).
 */
export default function StatCard({
  icon: Icon,
  label,
  value,
  context,
  color = 'red',
  delta,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  context?: string;
  color?: Color;
  delta?: { text: string; positive: boolean };
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-admin">
      <div className="flex items-start justify-between">
        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${TILE[color]}`}>
          <Icon className="h-[22px] w-[22px]" />
        </span>
        {delta && (
          <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${delta.positive ? 'text-emerald-400' : 'text-red-400'}`}>
            {delta.positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {delta.text}
          </span>
        )}
      </div>
      <div className="mt-4 text-2xl font-black text-foreground leading-none tracking-tight">{value}</div>
      <div className="mt-1.5 text-sm text-muted-foreground">{label}</div>
      {context && <div className="mt-1 text-xs text-muted-foreground/80">{context}</div>}
    </div>
  );
}
