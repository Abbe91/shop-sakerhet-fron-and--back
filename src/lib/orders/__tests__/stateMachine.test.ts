import { describe, it, expect } from 'vitest';
import {
  ORDER_STATUSES,
  TERMINAL_STATUSES,
  InvalidTransitionError,
  allowedTransitions,
  assertTransition,
  canTransition,
  isOrderStatus,
  isTerminal,
  transition,
  type OrderActor,
  type OrderStatus,
} from '../stateMachine';

describe('isOrderStatus', () => {
  it('accepts every declared status', () => {
    for (const s of ORDER_STATUSES) expect(isOrderStatus(s)).toBe(true);
  });
  it('rejects unknown strings and non-strings', () => {
    expect(isOrderStatus('nope')).toBe(false);
    expect(isOrderStatus(42)).toBe(false);
    expect(isOrderStatus(null)).toBe(false);
    expect(isOrderStatus(undefined)).toBe(false);
  });
});

describe('isTerminal', () => {
  it('is true only for terminal statuses', () => {
    for (const s of ORDER_STATUSES) {
      expect(isTerminal(s)).toBe(TERMINAL_STATUSES.includes(s));
    }
  });
  it('terminal statuses have no outgoing transitions', () => {
    for (const s of TERMINAL_STATUSES) expect(allowedTransitions(s)).toEqual([]);
  });
});

describe('transition graph integrity', () => {
  it('every status has a transition list and all targets are valid statuses', () => {
    for (const from of ORDER_STATUSES) {
      const targets = allowedTransitions(from);
      expect(Array.isArray(targets)).toBe(true);
      for (const to of targets) {
        expect(isOrderStatus(to)).toBe(true);
        expect(to).not.toBe(from); // no self-loops
      }
    }
  });
});

describe('canTransition / assertTransition', () => {
  it('permits the direct-purchase path placed → awaiting_payment → paid → in_production', () => {
    expect(canTransition('placed', 'awaiting_payment')).toBe(true);
    expect(canTransition('awaiting_payment', 'paid')).toBe(true);
    expect(canTransition('paid', 'in_production')).toBe(true);
  });

  it('permits the full happy path draft → completed', () => {
    const path: OrderStatus[] = [
      'draft',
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
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i], path[i + 1])).toBe(true);
      expect(() => assertTransition(path[i], path[i + 1])).not.toThrow();
    }
  });

  it('permits the B2B invoice path approved → invoiced → in_production', () => {
    expect(canTransition('awaiting_payment', 'invoiced')).toBe(true);
    expect(canTransition('invoiced', 'in_production')).toBe(true);
    expect(canTransition('invoiced', 'paid')).toBe(true);
  });

  it('permits customer requesting changes (approval → back to drawing)', () => {
    expect(canTransition('awaiting_customer_approval', 'drawing_in_progress')).toBe(true);
  });

  it('rejects an illegal transition', () => {
    expect(canTransition('draft', 'shipped')).toBe(false);
    expect(canTransition('completed', 'placed')).toBe(false);
    expect(canTransition('shipped', 'cancelled')).toBe(false);
  });

  it('assertTransition throws InvalidTransitionError with from/to', () => {
    expect(() => assertTransition('draft', 'completed')).toThrow(InvalidTransitionError);
    try {
      assertTransition('draft', 'completed');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(InvalidTransitionError);
      const err = e as InvalidTransitionError;
      expect(err.from).toBe('draft');
      expect(err.to).toBe('completed');
      expect(err.name).toBe('InvalidTransitionError');
      expect(err.message).toContain('draft → completed');
    }
  });
});

describe('on_hold', () => {
  it('can be entered from active states and resumed or cancelled', () => {
    expect(canTransition('in_production', 'on_hold')).toBe(true);
    expect(canTransition('on_hold', 'in_production')).toBe(true);
    expect(canTransition('on_hold', 'cancelled')).toBe(true);
  });
});

describe('transition()', () => {
  const admin: OrderActor = { kind: 'admin', id: 'u1' };

  it('returns the new status and an audit event', () => {
    const { status, event } = transition('placed', 'drawing_in_progress', admin, {
      note: 'Startar ritning',
      at: '2026-11-24T10:00:00.000Z',
    });
    expect(status).toBe('drawing_in_progress');
    expect(event).toEqual({
      from: 'placed',
      to: 'drawing_in_progress',
      at: '2026-11-24T10:00:00.000Z',
      by: admin,
      note: 'Startar ritning',
    });
  });

  it('defaults `at` to an ISO timestamp and `note` to undefined', () => {
    const { event } = transition('shipped', 'delivered', { kind: 'system' });
    expect(event.note).toBeUndefined();
    expect(() => new Date(event.at).toISOString()).not.toThrow();
    expect(event.at).toBe(new Date(event.at).toISOString());
  });

  it('records a customer actor (e.g. drawing approval)', () => {
    const customer: OrderActor = { kind: 'customer', id: 'c9' };
    const { status, event } = transition('awaiting_customer_approval', 'approved', customer);
    expect(status).toBe('approved');
    expect(event.by).toEqual(customer);
  });

  it('throws on an invalid transition instead of producing an event', () => {
    expect(() => transition('draft', 'paid', admin)).toThrow(InvalidTransitionError);
  });
});
