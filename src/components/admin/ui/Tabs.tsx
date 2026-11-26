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
          className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${t.active ? 'border-primary bg-primary/10 text-white' : 'border-border text-muted-foreground hover:text-white'}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
