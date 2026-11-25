import 'server-only';

import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export type AdminRole = 'owner' | 'admin' | 'production' | 'support';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

/**
 * The signed-in admin, or null. Verifies there's a Supabase session AND an active
 * `admin_users` row (checked via the service role to avoid RLS recursion). Admin auth is
 * email + password (same as the main site). Permissions are enforced server-side.
 */
export async function getAdminUser(): Promise<AdminUser | null> {
  const supabase = createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !supabaseAdmin) return null;

  const { data: row } = await supabaseAdmin
    .from('admin_users')
    .select('id, email, full_name, role, is_active')
    .eq('id', data.user.id)
    .maybeSingle();
  const a = row as { id: string; email: string; full_name: string; role: AdminRole; is_active: boolean } | null;
  if (!a || !a.is_active) return null;

  return { id: a.id, email: a.email, fullName: a.full_name, role: a.role };
}

/** Require an admin; redirect to the admin login otherwise. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdminUser();
  if (!admin) redirect('/admin/login');
  return admin;
}

/** Require one of the given roles; redirect to the dashboard if not permitted. */
export async function requireRole(roles: AdminRole[]): Promise<AdminUser> {
  const admin = await requireAdmin();
  if (!roles.includes(admin.role)) redirect('/admin');
  return admin;
}

/** Owners/admins can manage everything; production/support are limited. */
export function canManage(role: AdminRole): boolean {
  return role === 'owner' || role === 'admin';
}
