import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { getSidebarBadges } from '@/lib/admin/queries';
import { getUpcomingReminders } from '@/lib/admin/occasions';
import AdminChrome from '@/components/admin/AdminChrome';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  // The production role may only see Produktion + an individual order's spec (no money).
  if (admin.role === 'production') {
    const pathname = headers().get('x-pathname') ?? '';
    const allowed = pathname.startsWith('/admin/production') || /^\/admin\/orders\/[^/]+$/.test(pathname);
    if (!allowed) redirect('/admin/production');
  }

  const badges = await getSidebarBadges();
  const reminders = admin.role === 'production' ? [] : await getUpcomingReminders();

  return (
    <AdminChrome role={admin.role} email={admin.email} name={admin.fullName} badges={badges} reminders={reminders}>
      {children}
    </AdminChrome>
  );
}
