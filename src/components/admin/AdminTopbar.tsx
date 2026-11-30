'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Sun, Moon, ChevronDown, ExternalLink, CalendarClock } from 'lucide-react';
import AdminSignOut from '@/components/admin/AdminSignOut';
import CreateDraftButton from '@/components/admin/CreateDraftButton';
import type { AdminRole } from '@/lib/admin/auth';
import type { Reminder } from '@/lib/admin/occasions';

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
  reminders = [],
}: {
  email: string;
  name: string;
  role: AdminRole;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  badges: { orders: number; quotes: number };
  reminders?: Reminder[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const hasAlerts = badges.orders + badges.quotes + reminders.length > 0;

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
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

      <div className="relative" ref={bellRef}>
        <button onClick={() => setBellOpen((o) => !o)} className={`relative ${iconBtn}`} aria-label="Notiser">
          <Bell className="h-[18px] w-[18px]" />
          {hasAlerts && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary ring-2 ring-card" />}
        </button>
        {bellOpen && (
          <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-popover shadow-admin p-2 z-40">
            <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">Notiser</div>
            {(badges.orders > 0 || badges.quotes > 0) && (
              <Link href="/admin/orders" className="block rounded-lg px-2 py-2 text-sm text-gray-300 hover:bg-secondary hover:text-foreground">{badges.orders} ordrar att hantera · {badges.quotes} förfrågningar</Link>
            )}
            {reminders.length === 0 && badges.orders + badges.quotes === 0 && <div className="px-2 py-3 text-sm text-muted-foreground">Inga notiser.</div>}
            {reminders.map((r) => (
              <div key={r.key} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-secondary">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300"><CalendarClock className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><div className="text-sm text-foreground truncate">{r.name}</div><div className="text-[11px] text-muted-foreground">om {r.daysUntil === 0 ? 'idag' : `${r.daysUntil} dagar`} · {r.date}</div></div>
                <CreateDraftButton occasionKey={r.key} label="Skapa" className="shrink-0 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90" />
              </div>
            ))}
          </div>
        )}
      </div>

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
