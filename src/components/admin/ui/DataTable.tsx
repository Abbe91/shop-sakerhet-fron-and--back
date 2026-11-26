import type { ReactNode } from 'react';

export interface Column {
  label: string;
  align?: 'left' | 'right';
  className?: string;
}

/** Presentational, server-driven table: sticky header, hover rows, empty state. */
export default function DataTable({
  columns,
  children,
  isEmpty,
  empty = 'Inget att visa.',
}: {
  columns: Column[];
  children: ReactNode;
  isEmpty: boolean;
  empty?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-admin">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-muted-foreground text-xs uppercase">
            <tr>
              {columns.map((c, i) => (
                <th key={i} className={`px-4 py-2.5 font-medium ${c.align === 'right' ? 'text-right' : 'text-left'} ${c.className ?? ''}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isEmpty ? (
              <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">{empty}</td></tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Standard data-table row. */
export function Row({ children, href }: { children: ReactNode; href?: string }) {
  return <tr className={`border-t border-border hover:bg-white/5 ${href ? 'cursor-pointer' : ''}`}>{children}</tr>;
}
