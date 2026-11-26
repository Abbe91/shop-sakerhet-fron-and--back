'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { getRawCompany } from './settings';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

const companySchema = z.object({
  brandName: z.string().trim().min(1).max(80),
  legalName: z.string().trim().min(1).max(120),
  orgNumber: z.string().trim().regex(/^$|^\d{6}-?\d{4}$/, 'Org.nr ska vara NNNNNN-NNNN').max(20),
  vatNumber: z.string().trim().max(30),
  email: z.string().trim().email('Ogiltig e-post').max(160),
  phone: z.string().trim().max(40),
  bankgiro: z.string().trim().regex(/^$|^\d{3,4}-?\d{4}$/, 'Bankgiro ska vara NNN-NNNN eller NNNN-NNNN').max(20),
  warrantyYears: z.number().int().min(0).max(50),
  deliveryWeeks: z.number().int().min(1).max(52),
  installationArea: z.string().trim().max(80),
  deliveryArea: z.string().trim().max(80),
  manufacturingPartner: z.string().trim().max(120),
});

/** Update company settings — merges over the stored value so unexposed keys are preserved. */
export async function updateCompanySettings(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = companySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga uppgifter.' };

  const existing = await getRawCompany();
  const value = { ...existing, ...parsed.data };
  await supabaseAdmin!.from('settings').upsert({ key: 'company', value, is_public: true, updated_by: admin.id }, { onConflict: 'key' });
  await logAudit(admin, 'settings.company', 'settings', 'company', { orgNumber: parsed.data.orgNumber, bankgiro: parsed.data.bankgiro });
  for (const p of ['/admin/settings', '/admin', '/admin/production', '/admin/invoices']) revalidatePath(p);
  return { ok: true, message: 'Företagsuppgifter sparade.' };
}

const installationSchema = z.object({
  label: z.string().trim().min(1).max(80),
  prefixes: z.array(z.string().regex(/^\d{2,3}$/)).max(50),
  priceOre: z.number().int().min(0),
});

/** Update the installation (montering) area + price used at checkout. */
export async function updateInstallationSettings(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = installationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga uppgifter (postnummerprefix ska vara 2–3 siffror).' };

  await supabaseAdmin!.from('settings').upsert({ key: 'installation', value: parsed.data, is_public: true, updated_by: admin.id }, { onConflict: 'key' });
  await logAudit(admin, 'settings.installation', 'settings', 'installation', { priceOre: parsed.data.priceOre, prefixes: parsed.data.prefixes.length });
  for (const p of ['/admin/settings', '/kassa']) revalidatePath(p);
  return { ok: true, message: 'Monteringsinställningar sparade.' };
}
