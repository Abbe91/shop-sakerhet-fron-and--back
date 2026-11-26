import type { LucideIcon } from 'lucide-react';

/** Dashboard stat card: icon chip + big value + label + optional context line. */
export default function StatCard({
  icon: Icon,
  label,
  value,
  context,
  tone = 'default',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  context?: string;
  tone?: 'default' | 'warning';
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm hover:border-white/20 transition-colors">
      <div className={`inline-flex p-2 rounded-lg mb-3 ${tone === 'warning' ? 'bg-amber-500/15 text-amber-300' : 'bg-primary/10 text-primary'}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-2xl font-black text-white leading-none">{value}</div>
      <div className="text-xs text-muted-foreground mt-1.5">{label}</div>
      {context && <div className="text-xs text-gray-400 mt-1">{context}</div>}
    </div>
  );
}
