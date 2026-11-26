import Link from 'next/link';

export interface TabItem {
  href: string;
  label: string;
  active: boolean;
}

/** Filter/status tabs as links (server-rendered, URL-driven). */
export default function Tabs({ items }: { items: TabItem[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${t.active ? 'border-primary/40 bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary/60'}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
