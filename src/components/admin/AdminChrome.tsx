'use client';

import { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import Sidebar from '@/components/admin/Sidebar';
import AdminTopbar from '@/components/admin/AdminTopbar';
import type { AdminRole } from '@/lib/admin/auth';
import type { Reminder } from '@/lib/admin/occasions';

/**
 * The admin shell: scopes the navy `admin-theme`, holds the light/dark toggle, and
 * lays out the sidebar + topbar + content. Server data (role/email/badges/greeting)
 * is passed in from the layout.
 */
export default function AdminChrome({
  role,
  email,
  name,
  badges,
  reminders,
  children,
}: {
  role: AdminRole;
  email: string;
  name: string;
  badges: { orders: number; quotes: number };
  reminders: Reminder[];
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    if (localStorage.getItem('admin_theme') === 'light') setTheme('light');
  }, []);

  function toggleTheme() {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      localStorage.setItem('admin_theme', next);
      return next;
    });
  }

  return (
    <div className={`admin-theme ${theme === 'light' ? 'theme-light' : ''} min-h-screen bg-background text-foreground`}>
      <div className="md:flex">
        <Sidebar role={role} email={email} badges={badges} />
        <div className="flex-1 min-w-0 flex flex-col min-h-screen">
          <AdminTopbar email={email} name={name} role={role} theme={theme} onToggleTheme={toggleTheme} badges={badges} reminders={reminders} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
      <Toaster theme={theme} position="top-right" richColors />
    </div>
  );
}
