import { describe, it, expect } from 'vitest';
import { isInstallationArea, DEFAULT_INSTALLATION_AREA } from './installation';

describe('isInstallationArea', () => {
  it('accepts Gothenburg-area postcodes', () => {
    expect(isInstallationArea('41115')).toBe(true); // central Göteborg
    expect(isInstallationArea('421 32')).toBe(true); // with space
    expect(isInstallationArea('47500')).toBe(true);
  });

  it('rejects postcodes outside the area', () => {
    expect(isInstallationArea('11122')).toBe(false); // Stockholm
    expect(isInstallationArea('21115')).toBe(false); // Malmö
    expect(isInstallationArea('90325')).toBe(false); // Umeå
  });

  it('rejects malformed input', () => {
    expect(isInstallationArea('')).toBe(false);
    expect(isInstallationArea('abc')).toBe(false);
    expect(isInstallationArea('12')).toBe(false);
  });

  it('respects a custom area', () => {
    const area = { label: 'Test', prefixes: ['11'] };
    expect(isInstallationArea('11122', area)).toBe(true);
    expect(isInstallationArea('41115', area)).toBe(false);
  });

  it('exposes a default area label', () => {
    expect(DEFAULT_INSTALLATION_AREA.label).toBe('Göteborgsområdet');
  });
});
