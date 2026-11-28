'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { getTemplate } from '@/lib/marketing/templates';
import { sendCampaignTest, sendCampaignNow } from '@/lib/marketing/send';

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

export async function createCampaign(input: { name?: string; templateKey?: string }): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const tpl = input.templateKey ? getTemplate(input.templateKey) : undefined;
  const { data, error } = await supabaseAdmin!.from('campaigns').insert({
    name: input.name?.trim() || tpl?.name || 'Namnlös kampanj',
    subject: tpl?.subject ?? '', preview_text: tpl?.previewText ?? '',
    template_key: tpl?.key ?? '', blocks: tpl?.blocks ?? [], created_by: admin.id,
  }).select('id').single();
  if (error || !data) return { ok: false, error: 'Kunde inte skapa kampanjen.' };
  await logAudit(admin, 'marketing.campaign_create', 'campaigns', (data as { id: string }).id, { template: tpl?.key });
  revalidatePath('/admin/kampanjer');
  return { ok: true, id: (data as { id: string }).id };
}

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().max(120).optional(),
  subject: z.string().trim().max(200).optional(),
  previewText: z.string().trim().max(200).optional(),
  fromEmail: z.string().trim().email().max(160).optional(),
  fromName: z.string().trim().max(80).optional(),
  allConsented: z.boolean().optional(),
  segmentIds: z.array(z.string().uuid()).optional(),
  discountCodeId: z.string().uuid().nullable().optional(),
  blocks: z.array(z.record(z.unknown())).optional(),
});

export async function updateCampaign(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga fält.' };
  const d = parsed.data;
  const patch: Record<string, unknown> = {};
  if (d.name !== undefined) patch.name = d.name;
  if (d.subject !== undefined) patch.subject = d.subject;
  if (d.previewText !== undefined) patch.preview_text = d.previewText;
  if (d.fromEmail !== undefined) patch.from_email = d.fromEmail;
  if (d.fromName !== undefined) patch.from_name = d.fromName;
  if (d.allConsented !== undefined) patch.all_consented = d.allConsented;
  if (d.segmentIds !== undefined) patch.segment_ids = d.segmentIds;
  if (d.discountCodeId !== undefined) patch.discount_code_id = d.discountCodeId;
  if (d.blocks !== undefined) patch.blocks = d.blocks;
  await supabaseAdmin!.from('campaigns').update(patch).eq('id', d.id);
  revalidatePath(`/admin/kampanjer/${d.id}`);
  return { ok: true, message: 'Sparat.' };
}

export async function sendTest(id: string, to: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!z.string().email().safeParse(to.trim()).success) return { ok: false, error: 'Ogiltig e-postadress.' };
  const res = await sendCampaignTest(id, to.trim());
  await logAudit(admin, 'marketing.campaign_test', 'campaigns', id, { to });
  if (!res.ok) return { ok: false, error: 'E-posttjänsten returnerade ett fel.' };
  return { ok: true, message: res.dev ? 'Testutskick loggat (dev-läge – ingen e-post skickades).' : `Testutskick skickat till ${to}.` };
}

export async function sendNow(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const res = await sendCampaignNow(id);
  if (!res.ok) return { ok: false, error: res.error };
  await logAudit(admin, 'marketing.campaign_send', 'campaigns', id, { sent: res.sent, failed: res.failed, total: res.total, dev: res.dev });
  revalidatePath('/admin/kampanjer');
  revalidatePath(`/admin/kampanjer/${id}`);
  return { ok: true, message: res.dev ? `Kampanj loggad i dev-läge: ${res.sent} mottagare (ingen e-post skickades).` : `Kampanj skickad: ${res.sent} skickade, ${res.failed} misslyckade.` };
}

export async function scheduleCampaign(id: string, scheduledAt: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const when = new Date(scheduledAt);
  if (isNaN(when.getTime()) || when.getTime() < Date.now()) return { ok: false, error: 'Välj en tidpunkt i framtiden.' };
  await supabaseAdmin!.from('campaigns').update({ status: 'scheduled', scheduled_at: when.toISOString() }).eq('id', id);
  await logAudit(admin, 'marketing.campaign_schedule', 'campaigns', id, { scheduledAt: when.toISOString() });
  revalidatePath(`/admin/kampanjer/${id}`);
  return { ok: true, message: 'Schemalagd. (Automatiskt utskick aktiveras i nästa steg – använd Skicka nu tills dess.)' };
}

export async function deleteCampaign(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('campaigns').delete().eq('id', id);
  await logAudit(admin, 'marketing.campaign_delete', 'campaigns', id);
  revalidatePath('/admin/kampanjer');
  return { ok: true, message: 'Kampanj borttagen.' };
}
