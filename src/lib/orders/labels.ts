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

/** The normal forward sequence, for rendering a progress timeline. */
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
