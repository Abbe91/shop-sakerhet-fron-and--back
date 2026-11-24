import { describe, it, expect, vi } from 'vitest';

// The route loads coefficients from Supabase; outside a request scope the loader falls
// back to the seed coefficients. Mock the server client so no real network is attempted.
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: () => {
    throw new Error('no DB in test — loader falls back to seed');
  },
}));

import { POST } from '../route';

function makeReq(body: unknown) {
  return new Request('http://localhost/api/price', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const VALID = {
  widthMm: 1000,
  heightMm: 1200,
  thicknessMm: 6,
  quantity: 1,
  addOns: ['vinkelMontering', 'bygelHang', 'las', 'lackering', 'galvning'],
};

describe('POST /api/price', () => {
  it('returns 200 and the seed-based price for the reference case', async () => {
    const res = await POST(makeReq(VALID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.priceInclMomsOre).toBe(1_138_000);
    expect(data.priceExMomsOre).toBe(910_400);
    expect(data.vatOre).toBe(227_600);
  });

  it('returns 400 for invalid JSON', async () => {
    const res = await POST(makeReq('not json'));
    expect(res.status).toBe(400);
  });

  it.each([
    ['thickness 5', { ...VALID, thicknessMm: 5 }],
    ['width too small', { ...VALID, widthMm: 100 }],
    ['quantity 0', { ...VALID, quantity: 0 }],
    ['unknown add-on', { ...VALID, addOns: ['lackering', 'nope'] }],
    ['negative freight', { ...VALID, freightOre: -1 }],
  ] as const)('returns 400 for %s', async (_label, body) => {
    const res = await POST(makeReq(body));
    expect(res.status).toBe(400);
  });
});
