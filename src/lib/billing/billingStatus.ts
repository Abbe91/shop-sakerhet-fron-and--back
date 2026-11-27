export type BillingStatus = 'unpaid' | 'paid' | 'overdue' | 'refunded' | 'partial';

const LABEL: Record<BillingStatus, string> = {
  unpaid: 'Obetald',
  paid: 'Betald',
  overdue: 'Förfallen',
  refunded: 'Återbetald',
  partial: 'Delvis återbetald',
};

export function billingStatusLabel(s: BillingStatus): string {
  return LABEL[s];
}

const PAID_ORDER_STATUSES = new Set(['paid', 'in_production', 'ready_to_ship', 'shipped', 'delivered', 'completed', 'invoiced']);

/**
 * Derive the display billing status from the order status, its payments and the document's
 * due date. Refunds win; then paid; then overdue (past due & unpaid); otherwise unpaid.
 */
export function deriveBillingStatus(input: {
  orderStatus: string;
  paymentStatuses: string[];
  dueDate: string | null;
  refundedPartial?: boolean;
  now?: Date;
}): BillingStatus {
  const now = input.now ?? new Date();
  if (input.orderStatus === 'refunded' || input.paymentStatuses.includes('refunded')) {
    return input.refundedPartial ? 'partial' : 'refunded';
  }
  if (input.refundedPartial) return 'partial';
  if (PAID_ORDER_STATUSES.has(input.orderStatus) || input.paymentStatuses.includes('succeeded')) return 'paid';
  if (input.dueDate && new Date(input.dueDate).getTime() < now.getTime()) return 'overdue';
  return 'unpaid';
}
