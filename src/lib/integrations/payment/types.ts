export interface PaymentInit {
  amountOre: number;
  orderNumber: string;
}

export interface PaymentInitResult {
  provider: string;
  /** Swedish instructions shown to the customer (bank transfer / invoice terms). */
  instructions: string;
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
