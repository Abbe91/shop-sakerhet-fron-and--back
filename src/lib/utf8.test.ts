import { describe, it, expect } from 'vitest';
import { repairMojibake } from './utf8';

describe('repairMojibake', () => {
  it('repairs UTF-8 decoded as Latin-1', () => {
    expect(repairMojibake('SkÃ¤rmbild 2026-11-24.png')).toBe('Skärmbild 2026-11-24.png');
    expect(repairMojibake('FÃ¶nstergaller.pdf')).toBe('Fönstergaller.pdf');
  });

  it('leaves correct text untouched', () => {
    expect(repairMojibake('Skärmbild.png')).toBe('Skärmbild.png');
    expect(repairMojibake('invoice-123.pdf')).toBe('invoice-123.pdf');
    expect(repairMojibake('')).toBe('');
  });
});
