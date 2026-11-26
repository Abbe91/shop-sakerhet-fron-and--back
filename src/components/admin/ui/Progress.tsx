type BarColor = 'blue' | 'green' | 'purple' | 'amber' | 'red';

const BAR: Record<BarColor, string> = {
  blue: 'bg-sky-400',
  green: 'bg-emerald-400',
  purple: 'bg-violet-400',
  amber: 'bg-amber-400',
  red: 'bg-primary',
};

/** A labelled progress row: label + value on top, a colored bar below. */
export default function ProgressRow({
  label,
  valueText,
  percent,
  color = 'blue',
}: {
  label: string;
  valueText: string;
  percent: number;
  color?: BarColor;
}) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1.5">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-foreground font-semibold">{valueText}</span>
      </div>
      <div className="h-2 rounded-full bg-secondary overflow-hidden">
        <div className={`h-full rounded-full ${BAR[color]} transition-all`} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}
