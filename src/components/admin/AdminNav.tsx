'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Package, MessageSquare, Tags, Users, Settings } from 'lucide-react';

const ITEMS = [
  { href: '/admin', label: 'Översikt', icon: LayoutDashboard, exact: true },
  { href: '/admin/orders', label: 'Ordrar', icon: Package },
  { href: '/admin/quotes', label: 'Offerter & Rådgivning', icon: MessageSquare },
  { href: '/admin/pricing', label: 'Produkter & priser', icon: Tags },
  { href: '/admin/customers', label: 'Kunder', icon: Users },
  { href: '/admin/settings', label: 'Inställningar', icon: Settings },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {ITEMS.map((i) => {
        const active = i.exact ? pathname === i.href : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${active ? 'bg-primary/10 text-white' : 'text-muted-foreground hover:text-white hover:bg-white/5'}`}>
            <i.icon className="w-4 h-4" /> {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
