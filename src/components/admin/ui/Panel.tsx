import type { ReactNode } from 'react';

/** A standard admin card/surface with an optional header. */
export default function Panel({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-border bg-card p-5 shadow-admin ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-4 gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-bold text-foreground">{title}</h2>}
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
