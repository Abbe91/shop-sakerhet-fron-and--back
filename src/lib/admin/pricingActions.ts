'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { logAudit } from './audit';
import { diffChanges } from './auditChanges';

type Result = { ok: true } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  // Only owner/admin may change prices.
  return admin && supabaseAdmin && (admin.role === 'owner' || admin.role === 'admin') ? admin : null;
}

async function recordHistory(adminId: string, entity: string, entityRef: string, oldValue: unknown, newValue: unknown, note = '') {
  await supabaseAdmin!.from('price_history').insert({ changed_by: adminId, entity, entity_ref: entityRef, old_value: oldValue, new_value: newValue, note });
}

/** Update global pricing settings: margin (TB), VAT rate, rounding step. */
export async function updatePriceSettings(input: { tb: number; vatRate: number; roundToOre: number }): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { tb, vatRate, roundToOre } = input;
  if (!(tb >= 0 && tb < 1)) return { ok: false, error: 'Marginal (TB) måste vara 0–99 %.' };
  if (!(vatRate >= 0 && vatRate < 2)) return { ok: false, error: 'Ogiltig moms.' };
  if (!(Number.isInteger(roundToOre) && roundToOre >= 1)) return { ok: false, error: 'Ogiltig avrundning.' };

  const { data: cur } = await supabaseAdmin!.from('price_settings').select('tb, vat_rate, round_to_ore').limit(1).maybeSingle();
  await supabaseAdmin!.from('price_settings').update({ tb, vat_rate: vatRate, round_to_ore: roundToOre }).eq('id', true);
  await recordHistory(admin.id, 'price_settings', 'global', cur, { tb, vat_rate: vatRate, round_to_ore: roundToOre });
  const changes = diffChanges(cur as Record<string, unknown> | null, { tb, vat_rate: vatRate, round_to_ore: roundToOre }, [
    { key: 'tb', label: 'Marginal (TB)', unit: 'pct' },
    { key: 'vat_rate', label: 'Moms', unit: 'pct' },
    { key: 'round_to_ore', label: 'Avrundning', unit: 'kr' },
  ]);
  await logAudit(admin, 'pricing.settings', 'price_settings', 'global', { changes });
  revalidatePath('/admin/pricing');
  return { ok: true };
}

/** Update steel cost per m² (öre) for a thickness. Manual edits clear the "derived" flag. */
export async function updateThicknessPrice(thicknessMm: number, costPerM2Ore: number): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!(Number.isInteger(costPerM2Ore) && costPerM2Ore >= 0)) return { ok: false, error: 'Ogiltigt pris.' };

  const { data: cur } = await supabaseAdmin!.from('thickness_prices').select('cost_per_m2_ore, is_derived').eq('thickness_mm', thicknessMm).maybeSingle();
  if (!cur) return { ok: false, error: 'Tjockleken hittades inte.' };
  await supabaseAdmin!.from('thickness_prices').update({ cost_per_m2_ore: costPerM2Ore, is_derived: false }).eq('thickness_mm', thicknessMm);
  await recordHistory(admin.id, 'thickness_prices', String(thicknessMm), cur, { cost_per_m2_ore: costPerM2Ore });
  const changes = diffChanges({ c: (cur as { cost_per_m2_ore: number }).cost_per_m2_ore }, { c: costPerM2Ore }, [{ key: 'c', label: `Stålpris ${thicknessMm} mm`, unit: 'kr', suffix: '/m²' }]);
  await logAudit(admin, 'pricing.thickness', 'thickness_prices', String(thicknessMm), { changes });
  revalidatePath('/admin/pricing');
  return { ok: true };
}

/** Update an extra's cost (öre). */
export async function updateExtraPrice(code: string, costOre: number): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!(Number.isInteger(costOre) && costOre >= 0)) return { ok: false, error: 'Ogiltigt pris.' };

  const { data: cur } = await supabaseAdmin!.from('extras').select('cost_ore').eq('code', code).maybeSingle();
  if (!cur) return { ok: false, error: 'Tillägget hittades inte.' };
  await supabaseAdmin!.from('extras').update({ cost_ore: costOre }).eq('code', code);
  await recordHistory(admin.id, 'extras', code, cur, { cost_ore: costOre });
  const changes = diffChanges({ c: (cur as { cost_ore: number }).cost_ore }, { c: costOre }, [{ key: 'c', label: `Tillägg ${code}`, unit: 'kr' }]);
  await logAudit(admin, 'pricing.extra', 'extras', code, { changes });
  revalidatePath('/admin/pricing');
  return { ok: true };
}

/** Enable/disable an extra (controls whether the option appears in the configurator). */
export async function setExtraActive(code: string, isActive: boolean): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data: cur } = await supabaseAdmin!.from('extras').select('is_active').eq('code', code).maybeSingle();
  await supabaseAdmin!.from('extras').update({ is_active: isActive }).eq('code', code);
  const changes = diffChanges({ a: (cur as { is_active: boolean } | null)?.is_active }, { a: isActive }, [{ key: 'a', label: `Tillägg ${code} aktivt`, unit: 'bool' }]);
  await logAudit(admin, 'pricing.extra_active', 'extras', code, { changes });
  revalidatePath('/admin/pricing');
  return { ok: true };
}
