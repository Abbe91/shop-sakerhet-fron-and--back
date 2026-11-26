import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Toaster } from 'sonner';
import { requireAdmin } from '@/lib/admin/auth';
import { getSidebarBadges } from '@/lib/admin/queries';
import Sidebar from '@/components/admin/Sidebar';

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

  return (
    <div className="min-h-screen bg-background">
      <div className="md:flex">
        <Sidebar role={admin.role} email={admin.email} badges={badges} />
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      <Toaster theme="dark" position="top-right" richColors />
    </div>
  );
}
