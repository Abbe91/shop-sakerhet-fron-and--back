import { requireRole } from '@/lib/admin/auth';
import { listAdminUsers } from '@/lib/admin/users';
import UsersManager from '@/components/admin/UsersManager';
import PageHeader from '@/components/admin/ui/PageHeader';

export const dynamic = 'force-dynamic';

export default async function AdminUsers() {
  const me = await requireRole(['owner', 'admin']);
  const users = await listAdminUsers();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Användare & roller" subtitle="Hantera administratörer och deras behörigheter. Ändringar loggas." />
      <UsersManager users={users} currentUserId={me.id} currentRole={me.role} />
    </div>
  );
}
