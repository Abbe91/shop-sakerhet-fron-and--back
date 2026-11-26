'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, MessageSquare, Users, Receipt, Factory, Tags, Truck,
  FileText, Image as ImageIcon, Plug, Settings, Shield, ScrollText, ExternalLink,
  ChevronsLeft, Menu, X, type LucideIcon,
} from 'lucide-react';
import AdminSignOut from '@/components/admin/AdminSignOut';
import type { AdminRole } from '@/lib/admin/auth';

interface Item { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: 'orders' | 'quotes'; prodOnly?: boolean }
interface Group { label: string | null; items: Item[] }

const GROUPS: Group[] = [
  { label: null, items: [{ href: '/admin', label: 'Översikt', icon: LayoutDashboard, exact: true }] },
  { label: 'Försäljning', items: [
    { href: '/admin/orders', label: 'Ordrar', icon: Package, badge: 'orders' },
    { href: '/admin/quotes', label: 'Rådgivning & offerter', icon: MessageSquare, badge: 'quotes' },
    { href: '/admin/customers', label: 'Kunder', icon: Users },
    { href: '/admin/invoices', label: 'Fakturor & betalningar', icon: Receipt },
  ] },
  { label: 'Produktion', items: [{ href: '/admin/production', label: 'Produktion', icon: Factory, prodOnly: true }] },
  { label: 'Katalog', items: [
    { href: '/admin/pricing', label: 'Modeller & priser', icon: Tags },
    { href: '/admin/shipping', label: 'Frakt & rabatter', icon: Truck },
  ] },
  { label: 'Innehåll', items: [
    { href: '/admin/content', label: 'Innehåll & e-post', icon: FileText },
    { href: '/admin/media', label: 'Media', icon: ImageIcon },
  ] },
  { label: 'System', items: [
    { href: '/admin/integrations', label: 'Integrationer', icon: Plug },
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

  const NavList = ({ compact }: { compact: boolean }) => (
    <nav className="space-y-4">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.label && !compact && <div className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">{g.label}</div>}
          <div className="space-y-0.5">
            {g.items.map((i) => {
              const active = i.exact ? pathname === i.href : pathname.startsWith(i.href);
              const count = badgeFor(i);
              return (
                <Link key={i.href} href={i.href} title={compact ? i.label : undefined}
                  className={`group relative flex items-center gap-2.5 rounded-md px-3 h-10 text-sm transition-colors ${active ? 'bg-primary/10 text-white border-l-2 border-primary pl-[10px]' : 'text-muted-foreground hover:text-white hover:bg-white/5'}`}>
                  <i.icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate flex-1">{i.label}</span>}
                  {count > 0 && (
                    <span className={compact
                      ? 'absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary'
                      : 'ml-auto min-w-[20px] h-5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center'}>
                      {!compact && count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const Footer = ({ compact }: { compact: boolean }) => (
    <div className="mt-auto pt-3 border-t border-border space-y-2">
      <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-md px-3 h-9 text-sm text-muted-foreground hover:text-white hover:bg-white/5">
        <ExternalLink className="h-4 w-4 shrink-0" />{!compact && 'Visa butiken'}
      </a>
      {!compact && <div className="px-3 text-xs text-muted-foreground truncate">{email}<br /><span className="uppercase tracking-wide text-[10px]">{role}</span></div>}
      <div className="px-3"><AdminSignOut /></div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-background px-4 h-14">
        <button onClick={() => setMobileOpen(true)} aria-label="Öppna meny" className="text-gray-300"><Menu className="h-5 w-5" /></button>
        <Image src="/Logo_galler.png" alt="Säkerhetab" width={339} height={164} className="h-7 w-auto" />
        <span className="text-xs text-muted-foreground ml-auto uppercase tracking-wide">Admin</span>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-card border-r border-border p-3 flex flex-col">
            <div className="flex items-center justify-between mb-4 px-1">
              <Image src="/Logo_galler.png" alt="Säkerhetab" width={339} height={164} className="h-8 w-auto" />
              <button onClick={() => setMobileOpen(false)} aria-label="Stäng"><X className="h-5 w-5 text-gray-300" /></button>
            </div>
            <div className="flex-1 overflow-y-auto"><NavList compact={false} /></div>
            <Footer compact={false} />
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col shrink-0 border-r border-border bg-card p-3 h-screen sticky top-0 transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
        <div className="flex items-center justify-between mb-5 px-1 h-9">
          <Image src="/Logo_galler.png" alt="Säkerhetab" width={339} height={164} className={collapsed ? 'h-7 w-auto mx-auto' : 'h-8 w-auto'} />
          {!collapsed && <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Admin</span>}
        </div>
        <div className="flex-1 overflow-y-auto"><NavList compact={collapsed} /></div>
        <button onClick={toggleCollapse} aria-label={collapsed ? 'Expandera' : 'Fäll ihop'} className="mb-1 flex items-center gap-2 rounded-md px-3 h-9 text-xs text-muted-foreground hover:text-white hover:bg-white/5">
          <ChevronsLeft className={`h-4 w-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />{!collapsed && 'Fäll ihop'}
        </button>
        <Footer compact={collapsed} />
      </aside>
    </>
  );
}
