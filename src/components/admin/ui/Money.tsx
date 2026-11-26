import { formatKronor } from '@/lib/money';

/** Render an öre amount as "11 915 kr" with an optional incl./excl. moms label. */
export default function Money({ ore, label, className }: { ore: number; label?: 'incl' | 'excl'; className?: string }) {
  return (
    <span className={className}>
      {formatKronor(ore)}
      {label && <span className="text-muted-foreground text-xs ml-1">{label === 'incl' ? 'inkl. moms' : 'exkl. moms'}</span>}
    </span>
  );
}
