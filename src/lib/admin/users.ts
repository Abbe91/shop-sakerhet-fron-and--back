import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { AdminRole } from './auth';

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
}

export async function listAdminUsers(): Promise<AdminUserRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('admin_users')
    .select('id, email, full_name, role, is_active, created_at')
    .order('created_at');
  return ((data ?? []) as { id: string; email: string; full_name: string; role: AdminRole; is_active: boolean; created_at: string }[]).map((r) => ({
    id: r.id, email: r.email, fullName: r.full_name, role: r.role, isActive: r.is_active, createdAt: r.created_at,
  }));
}
