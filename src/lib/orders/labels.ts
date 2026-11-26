import type { OrderStatus } from './stateMachine';

/** Swedish labels for order statuses (customer-facing). */
export const ORDER_STATUS_LABEL_SV: Record<OrderStatus, string> = {
  draft: 'Utkast',
  placed: 'Order mottagen',
  drawing_in_progress: 'Ritning tas fram',
  awaiting_customer_approval: 'Väntar på ditt godkännande',
  approved: 'Ritning godkänd',
  awaiting_payment: 'Väntar på betalning',
  paid: 'Betald',
  invoiced: 'Fakturerad',
  in_production: 'I produktion',
  ready_to_ship: 'Klar för leverans',
  shipped: 'Skickad',
  delivered: 'Levererad',
  completed: 'Slutförd',
  cancelled: 'Avbruten',
  refunded: 'Återbetalad',
  on_hold: 'Pausad',
};

/** Standard direct-purchase timeline (A/B/C/E/F) — no drawing-approval steps. */
export const STANDARD_TIMELINE: OrderStatus[] = [
  'placed',
  'awaiting_payment',
  'paid',
  'in_production',
  'ready_to_ship',
  'shipped',
  'delivered',
  'completed',
];

/** Full timeline including the drawing-approval steps (consultation/quote orders that used them). */
export const ORDER_TIMELINE: OrderStatus[] = [
  'placed',
  'drawing_in_progress',
  'awaiting_customer_approval',
  'approved',
  'awaiting_payment',
  'paid',
  'in_production',
  'ready_to_ship',
  'shipped',
  'delivered',
  'completed',
];

const DRAWING_STATUSES = ['drawing_in_progress', 'awaiting_customer_approval', 'approved'];

/**
 * Pick the timeline for an order: the standard (no-drawing) one unless the order has actually
 * passed through a drawing-approval status (detected from its events).
 */
export function pickTimeline(statusesSeen: string[]): OrderStatus[] {
  return statusesSeen.some((s) => DRAWING_STATUSES.includes(s)) ? ORDER_TIMELINE : STANDARD_TIMELINE;
}
