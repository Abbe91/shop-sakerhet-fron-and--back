'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { canManage } from './auth';
import { logAudit } from './audit';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  // Shipping rates & discounts affect pricing → owner/admin only.
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

// ── Shipping rules ────────────────────────────────────────────────────────────

const ruleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Ange ett namn').max(80),
  zone: z.string().trim().max(60).default(''),
  postcodePrefix: z.string().trim().regex(/^\d{0,5}$/, 'Postnummerprefix ska vara 0–5 siffror').default(''),
  minWeightG: z.number().int().min(0),
  maxWeightG: z.number().int().min(0).nullable(),
  maxLengthMm: z.number().int().min(0).nullable(),
  priceOre: z.number().int().min(0),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
});

export async function upsertShippingRule(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig fraktregel.' };
  const d = parsed.data;
  if (d.maxWeightG != null && d.maxWeightG < d.minWeightG) return { ok: false, error: 'Max vikt får inte vara mindre än min vikt.' };

  const row = {
    name: d.name, zone: d.zone, postcode_prefix: d.postcodePrefix, min_weight_g: d.minWeightG,
    max_weight_g: d.maxWeightG, max_length_mm: d.maxLengthMm, price_ore: d.priceOre, sort_order: d.sortOrder, is_active: d.isActive,
  };
  if (d.id) {
    await supabaseAdmin!.from('shipping_rules').update(row).eq('id', d.id);
    await logAudit(admin, 'shipping.rule_update', 'shipping_rules', d.id, row);
  } else {
    const { data: created } = await supabaseAdmin!.from('shipping_rules').insert(row).select('id').single();
    await logAudit(admin, 'shipping.rule_create', 'shipping_rules', (created as { id: string } | null)?.id ?? '', row);
  }
  revalidatePath('/admin/shipping');
  return { ok: true, message: 'Fraktregel sparad.' };
}

export async function deleteShippingRule(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('shipping_rules').delete().eq('id', id);
  await logAudit(admin, 'shipping.rule_delete', 'shipping_rules', id);
  revalidatePath('/admin/shipping');
  return { ok: true, message: 'Fraktregel borttagen.' };
}

// ── Discount codes ────────────────────────────────────────────────────────────

const discountSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(2, 'Koden är för kort').max(40).regex(/^[A-Za-z0-9_-]+$/, 'Endast bokstäver, siffror, - och _'),
  kind: z.enum(['percent', 'fixed']),
  value: z.number().int().min(0),
  customerScope: z.enum(['any', 'private', 'business']),
  validFrom: z.string().nullable(),
  validUntil: z.string().nullable(),
  usageLimit: z.number().int().min(0).nullable(),
  isActive: z.boolean(),
}).refine((d) => d.kind !== 'percent' || d.value <= 100, { message: 'Procent får inte överstiga 100.', path: ['value'] });

export async function upsertDiscountCode(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = discountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig rabattkod.' };
  const d = parsed.data;

  const row = {
    code: d.code, kind: d.kind, value: d.value, customer_scope: d.customerScope,
    valid_from: d.validFrom || null, valid_until: d.validUntil || null, usage_limit: d.usageLimit, is_active: d.isActive,
  };
  if (d.id) {
    const { error } = await supabaseAdmin!.from('discount_codes').update(row).eq('id', d.id);
    if (error) return { ok: false, error: error.code === '23505' ? 'Koden finns redan.' : 'Kunde inte spara.' };
    await logAudit(admin, 'discount.update', 'discount_codes', d.id, row);
  } else {
    const { data: created, error } = await supabaseAdmin!.from('discount_codes').insert(row).select('id').single();
    if (error) return { ok: false, error: error.code === '23505' ? 'Koden finns redan.' : 'Kunde inte spara.' };
    await logAudit(admin, 'discount.create', 'discount_codes', (created as { id: string } | null)?.id ?? '', row);
  }
  revalidatePath('/admin/shipping');
  return { ok: true, message: 'Rabattkod sparad.' };
}

export async function deleteDiscountCode(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('discount_codes').delete().eq('id', id);
  await logAudit(admin, 'discount.delete', 'discount_codes', id);
  revalidatePath('/admin/shipping');
  return { ok: true, message: 'Rabattkod borttagen.' };
}
