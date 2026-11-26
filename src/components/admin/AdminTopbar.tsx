'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Sun, Moon, ChevronDown, ExternalLink } from 'lucide-react';
import AdminSignOut from '@/components/admin/AdminSignOut';
import type { AdminRole } from '@/lib/admin/auth';

const ROLE_LABEL: Record<AdminRole, string> = { owner: 'Ägare', admin: 'Administratör', production: 'Produktion', support: 'Support' };

/** Sticky admin topbar: notifications, light/dark toggle, profile menu. Desktop only
 * (the sidebar carries its own compact bar on mobile). */
export default function AdminTopbar({
  email,
  name,
  role,
  theme,
  onToggleTheme,
  badges,
}: {
  email: string;
  name: string;
  role: AdminRole;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  badges: { orders: number; quotes: number };
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasAlerts = badges.orders + badges.quotes > 0;

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const iconBtn = 'inline-flex items-center justify-center h-10 w-10 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors';

  return (
    <header className="hidden md:flex items-center justify-end gap-2 sticky top-0 z-30 bg-background/80 backdrop-blur border-b border-border px-6 h-16">
      <Link href="/" target="_blank" rel="noopener noreferrer" className="mr-auto inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ExternalLink className="h-4 w-4" /> Visa butiken
      </Link>

      <button className={`relative ${iconBtn}`} aria-label="Notiser" title={hasAlerts ? `${badges.orders} ordrar · ${badges.quotes} förfrågningar` : 'Inga notiser'}>
        <Bell className="h-[18px] w-[18px]" />
        {hasAlerts && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />}
      </button>

      <button onClick={onToggleTheme} className={iconBtn} aria-label="Växla tema">
        {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </button>

      <div className="relative" ref={menuRef}>
        <button onClick={() => setMenuOpen((o) => !o)} className="inline-flex items-center gap-2 h-10 pl-1.5 pr-2.5 rounded-xl border border-border bg-card hover:border-white/20 transition-colors">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary text-xs font-bold">
            {(name || email).slice(0, 1).toUpperCase()}
          </span>
          <span className="text-sm text-foreground max-w-[120px] truncate hidden lg:block">{name || email}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
        {menuOpen && (
          <div className="absolute right-0 mt-2 w-60 rounded-xl border border-border bg-popover shadow-admin p-2 z-40">
            <div className="px-2 py-2">
              <div className="text-sm font-medium text-foreground truncate">{name || 'Administratör'}</div>
              <div className="text-xs text-muted-foreground truncate">{email}</div>
              <div className="mt-1 inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">{ROLE_LABEL[role]}</div>
            </div>
            <div className="border-t border-border my-1" />
            <Link href="/admin/settings" className="block rounded-lg px-2 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary">Inställningar</Link>
            <div className="px-2 py-1"><AdminSignOut /></div>
          </div>
        )}
      </div>
    </header>
  );
}
