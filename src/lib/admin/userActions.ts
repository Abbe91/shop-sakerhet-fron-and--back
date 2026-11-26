'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage, type AdminRole } from './auth';
import { logAudit } from './audit';

type Result = { ok: true; message?: string } | { ok: false; error: string };

const ROLES: AdminRole[] = ['owner', 'admin', 'production', 'support'];
const ROLE_LABEL: Record<AdminRole, string> = { owner: 'Ägare', admin: 'Administratör', production: 'Produktion', support: 'Support' };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

/** Number of currently-active owners (to guard against locking everyone out). */
async function activeOwnerCount(): Promise<number> {
  const { count } = await supabaseAdmin!.from('admin_users').select('id', { count: 'exact', head: true }).eq('role', 'owner').eq('is_active', true);
  return count ?? 0;
}

async function getTarget(id: string): Promise<{ id: string; role: AdminRole; is_active: boolean } | null> {
  const { data } = await supabaseAdmin!.from('admin_users').select('id, role, is_active').eq('id', id).maybeSingle();
  return (data as { id: string; role: AdminRole; is_active: boolean } | null) ?? null;
}

const createSchema = z.object({
  email: z.string().trim().email('Ogiltig e-post').max(160),
  password: z.string().min(10, 'Minst 10 tecken').max(100),
  fullName: z.string().trim().max(100).default(''),
  role: z.enum(['owner', 'admin', 'production', 'support']),
});

/** Create a new admin: provisions an auth user (service role) + the admin_users row. */
export async function createAdminUser(input: unknown): Promise<Result> {
  const actor = await auth();
  if (!actor) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga uppgifter.' };
  const d = parsed.data;
  if (d.role === 'owner' && actor.role !== 'owner') return { ok: false, error: 'Endast ägare kan skapa ägare.' };

  // Create or find the auth user, then (re)activate the admin role.
  let userId: string | undefined;
  const { data: created, error } = await supabaseAdmin!.auth.admin.createUser({ email: d.email, password: d.password, email_confirm: true });
  if (error) {
    if (!/already|registered|exists/i.test(error.message)) return { ok: false, error: 'Kunde inte skapa användaren.' };
    const { data: list } = await supabaseAdmin!.auth.admin.listUsers();
    userId = list.users.find((u) => u.email?.toLowerCase() === d.email.toLowerCase())?.id;
    if (!userId) return { ok: false, error: 'Användaren finns men kunde inte hittas.' };
    await supabaseAdmin!.auth.admin.updateUserById(userId, { password: d.password });
  } else {
    userId = created.user.id;
  }

  const { error: upErr } = await supabaseAdmin!.from('admin_users').upsert({ id: userId, email: d.email, full_name: d.fullName, role: d.role, is_active: true }, { onConflict: 'id' });
  if (upErr) return { ok: false, error: 'Kunde inte spara admin-rollen.' };
  await logAudit(actor, 'user.create', 'admin_users', userId, { email: d.email, role: d.role });
  revalidatePath('/admin/users');
  return { ok: true, message: `${d.email} tillagd som ${d.role}.` };
}

export async function setAdminRole(id: string, role: string): Promise<Result> {
  const actor = await auth();
  if (!actor) return { ok: false, error: 'Behörighet saknas.' };
  if (!ROLES.includes(role as AdminRole)) return { ok: false, error: 'Ogiltig roll.' };
  if (id === actor.id) return { ok: false, error: 'Du kan inte ändra din egen roll.' };

  const target = await getTarget(id);
  if (!target) return { ok: false, error: 'Användaren hittades inte.' };
  if ((role === 'owner' || target.role === 'owner') && actor.role !== 'owner') return { ok: false, error: 'Endast ägare kan ändra ägarrollen.' };
  if (target.role === 'owner' && role !== 'owner' && target.is_active && (await activeOwnerCount()) <= 1) return { ok: false, error: 'Kan inte degradera den sista ägaren.' };

  await supabaseAdmin!.from('admin_users').update({ role }).eq('id', id);
  await logAudit(actor, 'user.set_role', 'admin_users', id, { changes: [{ label: 'Roll', before: ROLE_LABEL[target.role], after: ROLE_LABEL[role as AdminRole] }] });
  revalidatePath('/admin/users');
  return { ok: true, message: 'Roll uppdaterad.' };
}

export async function setAdminActive(id: string, active: boolean): Promise<Result> {
  const actor = await auth();
  if (!actor) return { ok: false, error: 'Behörighet saknas.' };
  if (id === actor.id) return { ok: false, error: 'Du kan inte inaktivera dig själv.' };

  const target = await getTarget(id);
  if (!target) return { ok: false, error: 'Användaren hittades inte.' };
  if (target.role === 'owner' && actor.role !== 'owner') return { ok: false, error: 'Endast ägare kan ändra en ägare.' };
  if (!active && target.role === 'owner' && target.is_active && (await activeOwnerCount()) <= 1) return { ok: false, error: 'Kan inte inaktivera den sista ägaren.' };

  await supabaseAdmin!.from('admin_users').update({ is_active: active }).eq('id', id);
  await logAudit(actor, 'user.set_active', 'admin_users', id, { changes: [{ label: 'Status', before: target.is_active ? 'Aktiv' : 'Inaktiv', after: active ? 'Aktiv' : 'Inaktiv' }] });
  revalidatePath('/admin/users');
  return { ok: true, message: active ? 'Aktiverad.' : 'Inaktiverad.' };
}

/** Remove admin access entirely: deletes the admin_users row and the auth user. */
export async function deleteAdminUser(id: string): Promise<Result> {
  const actor = await auth();
  if (!actor) return { ok: false, error: 'Behörighet saknas.' };
  if (id === actor.id) return { ok: false, error: 'Du kan inte ta bort dig själv.' };

  const target = await getTarget(id);
  if (!target) return { ok: false, error: 'Användaren hittades inte.' };
  if (target.role === 'owner' && actor.role !== 'owner') return { ok: false, error: 'Endast ägare kan ta bort en ägare.' };
  if (target.role === 'owner' && target.is_active && (await activeOwnerCount()) <= 1) return { ok: false, error: 'Kan inte ta bort den sista ägaren.' };

  await supabaseAdmin!.from('admin_users').delete().eq('id', id);
  try { await supabaseAdmin!.auth.admin.deleteUser(id); } catch { /* row removed; auth cleanup best-effort */ }
  await logAudit(actor, 'user.delete', 'admin_users', id);
  revalidatePath('/admin/users');
  return { ok: true, message: 'Användare borttagen.' };
}
