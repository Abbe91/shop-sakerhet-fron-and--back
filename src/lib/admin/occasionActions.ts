'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { builtinOccasion } from '@/lib/marketing/occasions';
import { createCampaign } from './campaignActions';

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

export async function setOccasionEnabled(key: string, enabled: boolean): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('occasions').update({ enabled }).eq('key', key);
  await logAudit(admin, 'marketing.occasion_toggle', 'occasions', key, { enabled });
  revalidatePath('/admin/kampanjer/kalender');
  return { ok: true };
}

const editSchema = z.object({
  key: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  remindDays: z.number().int().min(0).max(365).optional(),
  templateKey: z.string().trim().max(40).optional(),
});

/** Edit an occasion's name / reminder lead / template (not its computed date). */
export async function updateOccasion(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga fält.' };
  const { key, ...rest } = parsed.data;
  const patch: Record<string, unknown> = {};
  if (rest.name !== undefined) patch.name = rest.name;
  if (rest.remindDays !== undefined) patch.remind_days = rest.remindDays;
  if (rest.templateKey !== undefined) patch.template_key = rest.templateKey;
  await supabaseAdmin!.from('occasions').update(patch).eq('key', key);
  await logAudit(admin, 'marketing.occasion_update', 'occasions', key, patch);
  revalidatePath('/admin/kampanjer/kalender');
  return { ok: true, message: 'Sparat.' };
}

const customSchema = z.object({
  name: z.string().trim().min(1, 'Ange ett namn').max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ogiltigt datum'),
  remindDays: z.number().int().min(0).max(365).default(30),
  templateKey: z.string().trim().max(40).default('nyhet'),
});

export async function createCustomOccasion(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = customSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga fält.' };
  const d = parsed.data;
  const key = `custom_${Date.now()}`;
  await supabaseAdmin!.from('occasions').insert({ key, name: d.name, rule: 'custom', custom_date: d.date, template_key: d.templateKey, remind_days: d.remindDays, created_by: admin.id });
  await logAudit(admin, 'marketing.occasion_create', 'occasions', key, { name: d.name, date: d.date });
  revalidatePath('/admin/kampanjer/kalender');
  return { ok: true, message: 'Tillfälle tillagt.' };
}

export async function deleteOccasion(key: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('occasions').select('rule').eq('key', key).maybeSingle();
  if ((data as { rule: string } | null)?.rule !== 'custom') return { ok: false, error: 'Fördefinierade tillfällen kan bara inaktiveras, inte tas bort.' };
  await supabaseAdmin!.from('occasions').delete().eq('key', key);
  await logAudit(admin, 'marketing.occasion_delete', 'occasions', key);
  revalidatePath('/admin/kampanjer/kalender');
  return { ok: true, message: 'Borttaget.' };
}

/** Create a draft campaign from an occasion's template (used by the bell + calendar buttons). */
export async function createDraftFromOccasion(key: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('occasions').select('name, template_key, rule, custom_date').eq('key', key).maybeSingle();
  const o = data as { name: string; template_key: string; rule: string; custom_date: string | null } | null;
  if (!o) return { ok: false, error: 'Tillfället hittades inte.' };
  const year = o.rule === 'custom' && o.custom_date ? o.custom_date.slice(0, 4) : (builtinOccasion(o.rule)?.compute(new Date().getUTCFullYear()).getUTCFullYear() ?? new Date().getUTCFullYear());
  return createCampaign({ name: `${o.name} ${year}`, templateKey: o.template_key || undefined });
}
