import { describe, it, expect } from 'vitest';
import { matchesSegment, isCampaignEligible, type ContactProjection } from './segment';

const base: ContactProjection = {
  consentStatus: 'subscribed', suppressed: false, softOptin: false, type: 'private',
  postcode: '41115', tags: [], ordersCount: 2, lastOrderAt: new Date().toISOString(), hasConsultation: false,
};
const c = (over: Partial<ContactProjection>): ContactProjection => ({ ...base, ...over });

describe('matchesSegment', () => {
  it('excludes suppressed unless includeSuppressed', () => {
    expect(matchesSegment(c({ suppressed: true }), {})).toBe(false);
    expect(matchesSegment(c({ suppressed: true }), { includeSuppressed: true })).toBe(true);
  });
  it('matches postcode prefixes (Göteborgsområdet)', () => {
    const crit = { postcodePrefixes: ['40', '41', '42', '43', '44', '45', '46', '47'] };
    expect(matchesSegment(c({ postcode: '411 15' }), crit)).toBe(true);
    expect(matchesSegment(c({ postcode: '11122' }), crit)).toBe(false);
  });
  it('matches type', () => {
    expect(matchesSegment(c({ type: 'business' }), { type: 'business' })).toBe(true);
    expect(matchesSegment(c({ type: 'private' }), { type: 'business' })).toBe(false);
  });
  it('never ordered vs ordered within days', () => {
    expect(matchesSegment(c({ ordersCount: 0 }), { neverOrdered: true })).toBe(true);
    expect(matchesSegment(c({ ordersCount: 1 }), { neverOrdered: true })).toBe(false);
    const old = new Date(Date.now() - 400 * 86_400_000).toISOString();
    expect(matchesSegment(c({ lastOrderAt: old }), { orderedWithinDays: 365 })).toBe(false);
    expect(matchesSegment(c({}), { orderedWithinDays: 365 })).toBe(true);
    expect(matchesSegment(c({ lastOrderAt: null, ordersCount: 0 }), { orderedWithinDays: 365 })).toBe(false);
  });
  it('consultation without order', () => {
    expect(matchesSegment(c({ hasConsultation: true, ordersCount: 0 }), { consultationNoOrder: true })).toBe(true);
    expect(matchesSegment(c({ hasConsultation: true, ordersCount: 3 }), { consultationNoOrder: true })).toBe(false);
  });
  it('tags (any) and consent filter', () => {
    expect(matchesSegment(c({ tags: ['brf', 'vip'] }), { tagsAny: ['vip'] })).toBe(true);
    expect(matchesSegment(c({ tags: ['brf'] }), { tagsAny: ['vip'] })).toBe(false);
    expect(matchesSegment(c({ consentStatus: 'unsubscribed' }), { consent: ['subscribed'] })).toBe(false);
  });
});

describe('isCampaignEligible', () => {
  it('requires subscribed and not suppressed', () => {
    expect(isCampaignEligible(c({}))).toBe(true);
    expect(isCampaignEligible(c({ consentStatus: 'pending' }))).toBe(false);
    expect(isCampaignEligible(c({ suppressed: true }))).toBe(false);
  });
});
