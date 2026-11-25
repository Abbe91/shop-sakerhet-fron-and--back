/**
 * Order state machine (mission §0 order flow).
 *
 * Pure, deterministic transition logic — no DB, no I/O — so it is 100 % unit-testable
 * and can be enforced identically on the server and mirrored by a DB enum/guard.
 * Every applied transition produces an {@link OrderEvent} the caller must persist to
 * `order_events` (who, when, from→to, note) and may use to trigger an email.
 *
 * Flow:
 *   draft → placed → drawing_in_progress → awaiting_customer_approval → approved
 *        → awaiting_payment → paid | invoiced → in_production → ready_to_ship
 *        → shipped → delivered → completed
 *   plus cancelled, refunded, on_hold.
 */

export const ORDER_STATUSES = [
  'draft',
  'placed',
  'drawing_in_progress',
  'awaiting_customer_approval',
  'approved',
  'awaiting_payment',
  'paid',
  'invoiced',
  'in_production',
  'ready_to_ship',
  'shipped',
  'delivered',
  'completed',
  'cancelled',
  'refunded',
  'on_hold',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses with no outgoing transitions. */
export const TERMINAL_STATUSES: readonly OrderStatus[] = ['completed', 'cancelled', 'refunded'];

/**
 * Allowed transitions. `cancelled` is reachable from every non-terminal state except
 * after production has started (in_production and later can't be cancelled, only
 * refunded / put on_hold). `on_hold` can resume to the common active states.
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ['placed', 'cancelled'],
  // Standard direct-purchase flow goes straight to payment. The drawing-approval path
  // (drawing_in_progress) is retained for consultation conversions / legacy only.
  placed: ['awaiting_payment', 'drawing_in_progress', 'on_hold', 'cancelled'],
  drawing_in_progress: ['awaiting_customer_approval', 'on_hold', 'cancelled'],
  // Customer approves, or requests changes (back to drawing).
  awaiting_customer_approval: ['approved', 'drawing_in_progress', 'on_hold', 'cancelled'],
  approved: ['awaiting_payment', 'on_hold', 'cancelled'],
  // Private pays; business is invoiced (30 days net) and production may start on invoice.
  awaiting_payment: ['paid', 'invoiced', 'on_hold', 'cancelled'],
  paid: ['in_production', 'refunded', 'on_hold'],
  invoiced: ['in_production', 'paid', 'refunded', 'on_hold'],
  in_production: ['ready_to_ship', 'on_hold'],
  ready_to_ship: ['shipped', 'on_hold'],
  shipped: ['delivered'],
  delivered: ['completed'],
  completed: [],
  cancelled: [],
  refunded: [],
  // Resume to the common active states, or cancel.
  on_hold: [
    'placed',
    'drawing_in_progress',
    'awaiting_customer_approval',
    'approved',
    'awaiting_payment',
    'in_production',
    'ready_to_ship',
    'cancelled',
  ],
};

/** Who performed a transition. */
export type OrderActor =
  | { kind: 'admin'; id: string }
  | { kind: 'customer'; id: string }
  | { kind: 'system' };

/** An audit record for a transition — persist to `order_events`. */
export interface OrderEvent {
  from: OrderStatus;
  to: OrderStatus;
  at: string; // ISO timestamp
  by: OrderActor;
  note?: string;
}

export class InvalidTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
  ) {
    super(`Invalid order transition: ${from} → ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

/** Type guard for a raw string. */
export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** Whether `status` is terminal (no outgoing transitions). */
export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/** The statuses reachable from `from` in one step. */
export function allowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

/** Whether `from → to` is a permitted transition. */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Throw {@link InvalidTransitionError} if `from → to` is not permitted. */
export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}

/**
 * Apply a transition. Returns the new status and the {@link OrderEvent} to persist.
 * Throws {@link InvalidTransitionError} if the transition is not allowed.
 *
 * @param at ISO timestamp; defaults to now. Injectable for deterministic tests.
 */
export function transition(
  from: OrderStatus,
  to: OrderStatus,
  by: OrderActor,
  options: { note?: string; at?: string } = {},
): { status: OrderStatus; event: OrderEvent } {
  assertTransition(from, to);
  return {
    status: to,
    event: {
      from,
      to,
      at: options.at ?? new Date().toISOString(),
      by,
      note: options.note,
    },
  };
}
