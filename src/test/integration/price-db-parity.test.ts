import { describe, it, expect } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';
import { computePrice } from '@/lib/pricing/calculate';
import { SEED_COEFFICIENTS } from '@/lib/pricing/coefficients';
import { ADD_ON_IDS, type AddOnId, type PriceCoefficients, type PriceRequest } from '@/lib/pricing/types';

// supabase-js needs a global WebSocket (Node < 22).
(globalThis as { WebSocket?: unknown }).WebSocket ??= WebSocket;

function loadLocalEnv(): Record<string, string> {
  const env: Record<string, string> = { ...process.env } as Record<string, string>;
  try {
    for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#')) env[m[1]] ??= m[2];
    }
  } catch {
    /* no .env.local */
  }
  return env;
}

const env = loadLocalEnv();
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const RUN = process.env.RUN_DB_TESTS === '1' && !!URL && !!ANON;

// Mirrors loadCoefficients.server.ts, but with a plain anon client (public catalog read).
async function loadFromDb(): Promise<PriceCoefficients> {
  const supabase = createClient(URL as string, ANON as string);
  const [thickness, extras, settings] = await Promise.all([
    supabase.from('thickness_prices').select('thickness_mm, cost_per_m2_ore').eq('is_active', true),
    supabase.from('extras').select('code, cost_ore').eq('is_active', true),
    supabase.from('price_settings').select('tb, vat_rate, round_to_ore').limit(1).maybeSingle(),
  ]);

  const steelCostPerM2Ore = { ...SEED_COEFFICIENTS.steelCostPerM2Ore };
  for (const row of (thickness.data ?? []) as { thickness_mm: number; cost_per_m2_ore: number }[]) {
    steelCostPerM2Ore[row.thickness_mm] = row.cost_per_m2_ore;
  }
  const addOnCostOre = { ...SEED_COEFFICIENTS.addOnCostOre };
  const known = new Set<string>(ADD_ON_IDS);
  for (const row of (extras.data ?? []) as { code: string; cost_ore: number }[]) {
    if (known.has(row.code)) addOnCostOre[row.code as AddOnId] = row.cost_ore;
  }
  const s = settings.data as { tb: number; vat_rate: number; round_to_ore: number } | null;
  return {
    steelCostPerM2Ore,
    addOnCostOre,
    tb: Number(s?.tb ?? SEED_COEFFICIENTS.tb),
    vatRate: Number(s?.vat_rate ?? SEED_COEFFICIENTS.vatRate),
    roundToOre: Number(s?.round_to_ore ?? SEED_COEFFICIENTS.roundToOre),
  };
}

const CASES: PriceRequest[] = [
  { widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] },
  { widthMm: 1000, heightMm: 1200, thicknessMm: 6, quantity: 1, addOns: ['vinkelMontering', 'bygelHang', 'las', 'lackering', 'galvning'] },
  { widthMm: 750, heightMm: 950, thicknessMm: 12, quantity: 3, addOns: ['las', 'gangjarn'], freightOre: 50_000 },
  { widthMm: 2000, heightMm: 2000, thicknessMm: 10, quantity: 1, addOns: ['galvning'] },
];

describe.skipIf(!RUN)('price parity — live DB coefficients vs seed', () => {
  it('DB coefficients equal the seed coefficients', async () => {
    const db = await loadFromDb();
    expect(db).toEqual(SEED_COEFFICIENTS);
  });

  it('computePrice is identical with DB-loaded vs seed coefficients', async () => {
    const db = await loadFromDb();
    for (const req of CASES) {
      expect(computePrice(req, db)).toEqual(computePrice(req, SEED_COEFFICIENTS));
    }
  });
});
