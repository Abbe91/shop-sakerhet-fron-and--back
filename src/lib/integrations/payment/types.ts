export interface PaymentInit {
  amountOre: number;
  orderNumber: string;
  /** Customer email (for the provider receipt / prefill). */
  customerEmail?: string;
}

export interface PaymentInitResult {
  provider: string;
  /** Swedish instructions shown to the customer (manual bank transfer / invoice terms). */
  instructions?: string;
  /** For redirect-based providers (Stripe Checkout): where to send the customer to pay. */
  redirectUrl?: string;
}

/**
 * PaymentProvider adapter interface (mission §4.1). At launch only the manual
 * (bank transfer) and invoice (B2B, 30 days net) adapters exist; Stripe/Klarna/Swish
 * drop in later implementing the same interface (+ getStatus/refund/handleWebhook).
 */
export interface PaymentProvider {
  readonly id: string;
  createPayment(orderId: string, init: PaymentInit): Promise<PaymentInitResult>;
}
