import { describe, it, expect } from 'vitest';
import { campaignSlug } from './slug';

describe('campaignSlug', () => {
  it('lowercases, hyphenates and trims', () => {
    expect(campaignSlug('Black Friday 2026')).toBe('black-friday-2026');
    expect(campaignSlug('  Jul & Nyår!  ')).toBe('jul-ny-r');
  });
  it('falls back when empty', () => {
    expect(campaignSlug('', 'cid')).toBe('cid');
    expect(campaignSlug('')).toBe('');
  });
});
