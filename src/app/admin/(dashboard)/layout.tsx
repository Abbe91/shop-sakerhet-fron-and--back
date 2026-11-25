import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { requireAdmin } from '@/lib/admin/auth';
import AdminNav from '@/components/admin/AdminNav';
import AdminSignOut from '@/components/admin/AdminSignOut';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="hidden md:flex w-60 flex-col border-r border-border p-4 shrink-0">
        <Link href="/admin" className="flex items-center gap-2 text-white mb-6">
          <ShieldCheck className="w-5 h-5 text-primary" /> <span className="font-black">Admin</span>
        </Link>
        <AdminNav />
        <div className="mt-auto pt-4 border-t border-border">
          <div className="text-xs text-muted-foreground mb-2 truncate">{admin.email}<br /><span className="uppercase tracking-wide">{admin.role}</span></div>
          <AdminSignOut />
        </div>
      </aside>
      <main className="flex-1 min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  );
}
