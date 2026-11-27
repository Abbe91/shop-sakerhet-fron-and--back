'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, MessageSquare, Users, Megaphone, Receipt, Factory, Tags, Truck,
  ImageIcon, Mail, Plug, Settings, Shield, ScrollText, ChevronsLeft, Menu, X, type LucideIcon,
} from 'lucide-react';
import AdminSignOut from '@/components/admin/AdminSignOut';
import type { AdminRole } from '@/lib/admin/auth';

interface Item { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: 'orders' | 'quotes'; prodOnly?: boolean }
interface Group { label: string | null; items: Item[] }

const GROUPS: Group[] = [
  { label: null, items: [
    { href: '/admin', label: 'Översikt', icon: LayoutDashboard, exact: true },
    { href: '/admin/orders', label: 'Ordrar', icon: Package, badge: 'orders' },
    { href: '/admin/production', label: 'Produktion', icon: Factory, prodOnly: true },
    { href: '/admin/quotes', label: 'Rådgivning & offerter', icon: MessageSquare, badge: 'quotes' },
    { href: '/admin/customers', label: 'Kunder', icon: Users },
    { href: '/admin/kampanjer', label: 'Kampanjer', icon: Megaphone },
    { href: '/admin/pricing', label: 'Modeller & priser', icon: Tags },
    { href: '/admin/invoices', label: 'Fakturor & betalningar', icon: Receipt },
    { href: '/admin/shipping', label: 'Frakt & rabatter', icon: Truck },
    { href: '/admin/content', label: 'Innehåll & media', icon: ImageIcon },
    { href: '/admin/email', label: 'E-post', icon: Mail },
    { href: '/admin/integrations', label: 'Integrationer', icon: Plug },
  ] },
  { label: 'Konto', items: [
    { href: '/admin/settings', label: 'Inställningar', icon: Settings },
    { href: '/admin/users', label: 'Användare & roller', icon: Shield },
    { href: '/admin/audit', label: 'Granskningslogg', icon: ScrollText },
  ] },
];

export default function Sidebar({
  role,
  email,
  badges,
}: {
  role: AdminRole;
  email: string;
  badges: { orders: number; quotes: number };
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => { setCollapsed(localStorage.getItem('admin_sidebar_collapsed') === '1'); }, []);
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  function toggleCollapse() { setCollapsed((c) => { localStorage.setItem('admin_sidebar_collapsed', c ? '0' : '1'); return !c; }); }

  // The production role only sees Produktion.
  const groups = role === 'production'
    ? GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.prodOnly) })).filter((g) => g.items.length > 0)
    : GROUPS;

  const badgeFor = (i: Item) => (i.badge === 'orders' ? badges.orders : i.badge === 'quotes' ? badges.quotes : 0);

  const Workspace = ({ compact }: { compact: boolean }) => (
    <div className={`flex items-center gap-2.5 rounded-xl border border-border bg-secondary/40 ${compact ? 'justify-center p-2' : 'px-3 py-2.5'}`}>
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background">
        <Image src="/Logo_galler.png" alt="Säkerhetab" width={339} height={164} className="h-6 w-auto" />
      </span>
      {!compact && (
        <div className="min-w-0">
          <div className="text-sm font-bold text-foreground leading-tight truncate">Säkerhetab</div>
          <div className="text-[11px] text-muted-foreground leading-tight">Admin</div>
        </div>
      )}
    </div>
  );

  const NavList = ({ compact }: { compact: boolean }) => (
    <nav className="space-y-5">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.label && !compact && <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">{g.label}</div>}
          <div className="space-y-1">
            {g.items.map((i) => {
              const active = i.exact ? pathname === i.href : pathname.startsWith(i.href);
              const count = badgeFor(i);
              return (
                <Link key={i.href} href={i.href} title={compact ? i.label : undefined}
                  className={`group relative flex items-center gap-3 rounded-xl h-11 text-sm font-medium transition-colors ${compact ? 'justify-center px-0' : 'px-3'} ${active ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'}`}>
                  {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary" />}
                  <i.icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-primary' : ''}`} />
                  {!compact && <span className="truncate flex-1">{i.label}</span>}
                  {count > 0 && (!compact
                    ? <span className="ml-auto min-w-[22px] h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">{count}</span>
                    : <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />)}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-background px-4 h-14">
        <button onClick={() => setMobileOpen(true)} aria-label="Öppna meny" className="text-muted-foreground"><Menu className="h-5 w-5" /></button>
        <Image src="/Logo_galler.png" alt="Säkerhetab" width={339} height={164} className="h-7 w-auto" />
        <span className="text-xs text-muted-foreground ml-auto uppercase tracking-wide">Admin</span>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-card border-r border-border p-3 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <Workspace compact={false} />
              <button onClick={() => setMobileOpen(false)} aria-label="Stäng" className="ml-2"><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>
            <div className="flex-1 overflow-y-auto"><NavList compact={false} /></div>
            <div className="pt-3 border-t border-border space-y-2">
              <a href="/" target="_blank" rel="noopener noreferrer" className="block px-1 text-xs text-muted-foreground hover:text-foreground">Visa butiken ↗</a>
              <div className="px-1 text-xs text-muted-foreground truncate">{email}</div>
              <div className="px-1"><AdminSignOut /></div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col shrink-0 border-r border-border bg-card p-3 h-screen sticky top-0 transition-all duration-300 ${collapsed ? 'w-[76px]' : 'w-64'}`}>
        <div className="mb-4"><Workspace compact={collapsed} /></div>
        <div className="flex-1 overflow-y-auto scrollbar-hide"><NavList compact={collapsed} /></div>
        <button onClick={toggleCollapse} aria-label={collapsed ? 'Visa meny' : 'Dölj meny'}
          className={`mt-2 flex items-center gap-2 rounded-xl h-10 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors ${collapsed ? 'justify-center px-0' : 'px-3'}`}>
          <ChevronsLeft className={`h-4 w-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />{!collapsed && 'Dölj'}
        </button>
      </aside>
    </>
  );
}
