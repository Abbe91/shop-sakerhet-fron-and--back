import { describe, it, expect } from 'vitest';
import { luhnCheckDigit, generateOcr } from './ocr';
import { deriveBillingStatus } from './billingStatus';
import { paymentMethodLabel, defaultMethodFor, methodFromStripeType } from './paymentMethod';

describe('ocr', () => {
  it('computes a Luhn check digit and appends it to the digits', () => {
    // All non-digits are stripped, so the base is the full digit run.
    expect(generateOcr('F-2026-000123')).toBe(`2026000123${luhnCheckDigit('2026000123')}`);
    expect(generateOcr(457)).toBe(`457${luhnCheckDigit('457')}`);
    expect(generateOcr(0)).toBe('00'); // '0' + check digit 0
  });
  it('produces an OCR that passes a Luhn validation of the whole string', () => {
    const ocr = generateOcr('457');
    // Validate: the full string (base+check) must have Luhn remainder 0.
    let sum = 0, dbl = false;
    for (let i = ocr.length - 1; i >= 0; i--) { let d = ocr.charCodeAt(i) - 48; if (dbl) { d *= 2; if (d > 9) d -= 9; } sum += d; dbl = !dbl; }
    expect(sum % 10).toBe(0);
  });
});

describe('deriveBillingStatus', () => {
  const base = { orderStatus: 'awaiting_payment', paymentStatuses: [] as string[], dueDate: null as string | null };
  it('is paid when the order is in a paid state', () => {
    expect(deriveBillingStatus({ ...base, orderStatus: 'in_production' })).toBe('paid');
    expect(deriveBillingStatus({ ...base, paymentStatuses: ['succeeded'] })).toBe('paid');
  });
  it('is refunded / partial', () => {
    expect(deriveBillingStatus({ ...base, orderStatus: 'refunded' })).toBe('refunded');
    expect(deriveBillingStatus({ ...base, paymentStatuses: ['succeeded'], refundedPartial: true })).toBe('partial');
  });
  it('is overdue when past due and unpaid, else unpaid', () => {
    expect(deriveBillingStatus({ ...base, dueDate: '2000-01-01' })).toBe('overdue');
    expect(deriveBillingStatus({ ...base, dueDate: '2999-01-01' })).toBe('unpaid');
    expect(deriveBillingStatus(base)).toBe('unpaid');
  });
});

describe('paymentMethod', () => {
  it('labels methods in Swedish', () => {
    expect(paymentMethodLabel('card')).toBe('Kort');
    expect(paymentMethodLabel('invoice')).toBe('Faktura 30 dagar');
  });
  it('maps stripe types and picks sensible defaults', () => {
    expect(methodFromStripeType('klarna')).toBe('klarna');
    expect(methodFromStripeType('unknown-x')).toBe('card');
    expect(defaultMethodFor('invoice', 'business')).toBe('invoice');
    expect(defaultMethodFor('stripe', 'private')).toBe('card');
    expect(defaultMethodFor('manual', 'private')).toBe('bankgiro');
  });
});
