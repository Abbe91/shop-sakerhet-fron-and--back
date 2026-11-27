/** Canonical payment-method codes used across the billing views. */
export type PaymentMethod = 'card' | 'klarna' | 'swish' | 'bankgiro' | 'cash' | 'invoice' | 'unknown';

const LABEL: Record<PaymentMethod, string> = {
  card: 'Kort',
  klarna: 'Klarna',
  swish: 'Swish',
  bankgiro: 'Bankgiro',
  cash: 'Kontant',
  invoice: 'Faktura 30 dagar',
  unknown: 'Okänt',
};

export function paymentMethodLabel(method: string): string {
  return LABEL[(method as PaymentMethod)] ?? (method || 'Okänt');
}

/** Map a Stripe payment_method_details.type to our canonical code. */
export function methodFromStripeType(type: string | null | undefined): PaymentMethod {
  switch (type) {
    case 'card': return 'card';
    case 'klarna': return 'klarna';
    case 'swish': return 'swish';
    default: return 'card';
  }
}

/**
 * Best-effort method for a payment/order when nothing more specific was captured:
 * stripe → card (until the real method is synced), invoice provider → invoice, manual → bankgiro.
 */
export function defaultMethodFor(provider: string, orderType: string): PaymentMethod {
  if (provider === 'invoice' || (orderType === 'business' && provider !== 'stripe')) return 'invoice';
  if (provider === 'stripe') return 'card';
  if (provider === 'swish') return 'swish';
  return 'bankgiro';
}
