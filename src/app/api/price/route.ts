import { NextResponse } from 'next/server';
import { computePrice } from '@/lib/pricing/calculate';
import { priceRequestSchema } from '@/lib/pricing/schema';
import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';

export const runtime = 'nodejs';

/**
 * Server-side price calculation. The ONLY authoritative price source — never trust a
 * price from the client (mission §4.3). Validates with Zod, loads admin-editable
 * coefficients from the DB (seed fallback), and returns öre.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = priceRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const coefficients = await loadCoefficients();
  const result = computePrice(parsed.data, coefficients);

  return NextResponse.json(result);
}
