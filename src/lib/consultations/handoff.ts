import type { CheckoutItemInput } from '@/lib/orders/checkoutSchema';

/** The configuration carried from the configurator into the consultation form (client-side). */
export interface ConsultConfig extends CheckoutItemInput {
  modelName: string;
  unitInclMomsOre: number;
  unitExMomsOre: number;
}

export const CONSULT_HANDOFF_KEY = 'sakerhetab_consult_v1';

export function writeConsultHandoff(c: ConsultConfig): void {
  try {
    sessionStorage.setItem(CONSULT_HANDOFF_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable */
  }
}

export function readConsultHandoff(): ConsultConfig | null {
  try {
    const raw = sessionStorage.getItem(CONSULT_HANDOFF_KEY);
    return raw ? (JSON.parse(raw) as ConsultConfig) : null;
  } catch {
    return null;
  }
}

export function clearConsultHandoff(): void {
  try {
    sessionStorage.removeItem(CONSULT_HANDOFF_KEY);
  } catch {
    /* ignore */
  }
}
