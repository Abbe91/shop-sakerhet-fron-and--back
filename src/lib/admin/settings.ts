import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { company as companyDefaults } from '@/lib/config/company';

export interface CompanySettings {
  brandName: string;
  legalName: string;
  orgNumber: string;
  vatNumber: string;
  email: string;
  phone: string;
  bankgiro: string;
  warrantyYears: number;
  deliveryWeeks: number;
  installationArea: string;
  deliveryArea: string;
  manufacturingPartner: string;
}

/** Raw stored `company` value (to preserve keys we don't expose when saving). */
export async function getRawCompany(): Promise<Record<string, unknown>> {
  if (!supabaseAdmin) return {};
  const { data } = await supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle();
  return ((data as { value: Record<string, unknown> } | null)?.value) ?? {};
}

export async function getCompanySettings(): Promise<CompanySettings> {
  const v = await getRawCompany();
  const str = (k: string, d: string) => (typeof v[k] === 'string' ? (v[k] as string) : d);
  const num = (k: string, d: number) => (typeof v[k] === 'number' ? (v[k] as number) : d);
  return {
    brandName: str('brandName', companyDefaults.brandName),
    legalName: str('legalName', companyDefaults.legalName),
    orgNumber: str('orgNumber', companyDefaults.orgNumber),
    vatNumber: str('vatNumber', companyDefaults.vatNumber),
    email: str('email', companyDefaults.email),
    phone: str('phone', companyDefaults.phoneDisplay),
    bankgiro: str('bankgiro', companyDefaults.bankgiro),
    warrantyYears: num('warrantyYears', companyDefaults.warrantyYears),
    deliveryWeeks: num('deliveryWeeks', companyDefaults.deliveryWeeks),
    installationArea: str('installationArea', companyDefaults.installationArea),
    deliveryArea: str('deliveryArea', companyDefaults.deliveryArea),
    manufacturingPartner: str('manufacturingPartner', companyDefaults.manufacturingPartner),
  };
}

export interface InstallationSettings {
  label: string;
  prefixes: string[];
  priceOre: number;
}

export async function getInstallationSettings(): Promise<InstallationSettings> {
  if (!supabaseAdmin) return { label: 'Göteborgsområdet', prefixes: [], priceOre: 0 };
  const { data } = await supabaseAdmin.from('settings').select('value').eq('key', 'installation').maybeSingle();
  const v = (data as { value: { label?: string; prefixes?: string[]; priceOre?: number } } | null)?.value;
  return { label: v?.label ?? 'Göteborgsområdet', prefixes: v?.prefixes ?? [], priceOre: v?.priceOre ?? 0 };
}
