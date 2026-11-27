/** A saved segment's criteria. All present fields must match (AND). Empty = everyone. */
export interface SegmentCriteria {
  /** Allowed consent statuses; if set, contact's status must be one of these. */
  consent?: ('subscribed' | 'pending' | 'unsubscribed' | 'none')[];
  /** Include suppressed contacts (default false — suppressed are excluded). */
  includeSuppressed?: boolean;
  type?: 'private' | 'business';
  /** Postcode must start with one of these prefixes. */
  postcodePrefixes?: string[];
  minOrders?: number;
  maxOrders?: number;
  /** Has an order within this many days. */
  orderedWithinDays?: number;
  neverOrdered?: boolean;
  /** Had a consultation but never ordered. */
  consultationNoOrder?: boolean;
  /** Has at least one of these tags. */
  tagsAny?: string[];
}

export interface ContactProjection {
  consentStatus: string;
  suppressed: boolean;
  softOptin: boolean;
  type: string;
  postcode: string;
  tags: string[];
  ordersCount: number;
  lastOrderAt: string | null;
  hasConsultation: boolean;
}

/** Pure predicate: does a contact match the segment criteria? */
export function matchesSegment(c: ContactProjection, crit: SegmentCriteria, now: Date = new Date()): boolean {
  if (!crit.includeSuppressed && c.suppressed) return false;
  if (crit.consent && crit.consent.length > 0 && !(crit.consent as string[]).includes(c.consentStatus)) return false;
  if (crit.type && c.type !== crit.type) return false;
  if (crit.postcodePrefixes && crit.postcodePrefixes.length > 0) {
    const pc = (c.postcode ?? '').replace(/\s+/g, '');
    if (!crit.postcodePrefixes.some((p) => pc.startsWith(p))) return false;
  }
  if (crit.minOrders != null && c.ordersCount < crit.minOrders) return false;
  if (crit.maxOrders != null && c.ordersCount > crit.maxOrders) return false;
  if (crit.neverOrdered && c.ordersCount > 0) return false;
  if (crit.orderedWithinDays != null) {
    if (!c.lastOrderAt) return false;
    if (now.getTime() - new Date(c.lastOrderAt).getTime() > crit.orderedWithinDays * 86_400_000) return false;
  }
  if (crit.consultationNoOrder && !(c.hasConsultation && c.ordersCount === 0)) return false;
  if (crit.tagsAny && crit.tagsAny.length > 0 && !crit.tagsAny.some((t) => c.tags.includes(t))) return false;
  return true;
}

/** Campaign-eligible = subscribed and not suppressed (the hard gate applied at send time). */
export function isCampaignEligible(c: ContactProjection): boolean {
  return c.consentStatus === 'subscribed' && !c.suppressed;
}
