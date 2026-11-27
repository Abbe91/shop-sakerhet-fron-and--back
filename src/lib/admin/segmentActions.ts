'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

const criteriaSchema = z.object({
  type: z.enum(['private', 'business']).optional(),
  postcodePrefixes: z.array(z.string().regex(/^\d{2,3}$/)).optional(),
  minOrders: z.number().int().min(0).optional(),
  maxOrders: z.number().int().min(0).optional(),
  orderedWithinDays: z.number().int().min(1).optional(),
  neverOrdered: z.boolean().optional(),
  consultationNoOrder: z.boolean().optional(),
  tagsAny: z.array(z.string().min(1)).optional(),
}).strip();

const saveSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Ange ett namn').max(80),
  description: z.string().trim().max(200).default(''),
  criteria: criteriaSchema,
});

export async function saveSegment(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltigt segment.' };
  const d = parsed.data;
  const row = { name: d.name, description: d.description, criteria: d.criteria };

  if (d.id) {
    const { error } = await supabaseAdmin!.from('segments').update(row).eq('id', d.id);
    if (error) return { ok: false, error: error.code === '23505' ? 'Namnet används redan.' : 'Kunde inte spara.' };
    await logAudit(admin, 'marketing.segment_update', 'segments', d.id, { name: d.name });
  } else {
    const { data: created, error } = await supabaseAdmin!.from('segments').insert({ ...row, created_by: admin.id }).select('id').single();
    if (error) return { ok: false, error: error.code === '23505' ? 'Namnet används redan.' : 'Kunde inte spara.' };
    await logAudit(admin, 'marketing.segment_create', 'segments', (created as { id: string } | null)?.id ?? '', { name: d.name });
  }
  revalidatePath('/admin/kampanjer/segment');
  return { ok: true, message: 'Segment sparat.' };
}

export async function deleteSegment(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('segments').select('is_preset').eq('id', id).maybeSingle();
  if ((data as { is_preset: boolean } | null)?.is_preset) return { ok: false, error: 'Fördefinierade segment kan inte tas bort.' };
  await supabaseAdmin!.from('segments').delete().eq('id', id);
  await logAudit(admin, 'marketing.segment_delete', 'segments', id);
  revalidatePath('/admin/kampanjer/segment');
  return { ok: true, message: 'Segment borttaget.' };
}
