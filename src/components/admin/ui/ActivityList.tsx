import type { LucideIcon } from 'lucide-react';

export type ActivityColor = 'blue' | 'green' | 'purple' | 'amber' | 'red';

const TILE: Record<ActivityColor, string> = {
  blue: 'bg-sky-500/15 text-sky-300',
  green: 'bg-emerald-500/15 text-emerald-300',
  purple: 'bg-violet-500/15 text-violet-300',
  amber: 'bg-amber-500/15 text-amber-300',
  red: 'bg-primary/15 text-primary',
};

export interface ActivityEntry {
  icon: LucideIcon;
  color: ActivityColor;
  title: string;
  subtitle?: string;
  at: string; // ISO timestamp
}

/** Swedish relative time: "nyss", "5 min sedan", "3 tim sedan", "2 dgr sedan". */
export function relativeTimeSv(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '';
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'nyss';
  if (min < 60) return `${min} min sedan`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs} tim sedan`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} dgr sedan`;
  return new Date(iso).toLocaleDateString('sv-SE');
}

export default function ActivityList({ items }: { items: ActivityEntry[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Ingen aktivitet än.</p>;
  return (
    <ul className="space-y-1">
      {items.map((a, i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-secondary/40 transition-colors">
          <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TILE[a.color]}`}>
            <a.icon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm text-foreground truncate">{a.title}</div>
            {a.subtitle && <div className="text-xs text-muted-foreground truncate">{a.subtitle}</div>}
          </div>
          <span className="text-xs text-muted-foreground whitespace-nowrap">{relativeTimeSv(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}
