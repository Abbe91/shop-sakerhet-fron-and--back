/**
 * Installation / site-visit area gating.
 *
 * Säkerhetab only offers mounting/installation (site visits) in the Gothenburg area
 * (mission §0). Delivery is nationwide; installation is NOT advertised elsewhere.
 * This is decided by the DELIVERY address's postcode, so the installation option is
 * surfaced at checkout (Phase 5), never in the configurator (which has no address).
 *
 * The postcode prefixes are editable in the dashboard via the `installation` setting
 * (see settings seed). `isInstallationArea` is pure and unit-tested.
 */
export interface InstallationArea {
  label: string;
  /** Postcode prefixes that qualify (digits; spaces are ignored in the input). */
  prefixes: string[];
}

/** Default Gothenburg-area postcodes (Storgöteborg ≈ 40xxx–47xxx). Editable in admin. */
export const DEFAULT_INSTALLATION_AREA: InstallationArea = {
  label: 'Göteborgsområdet',
  prefixes: ['40', '41', '42', '43', '44', '45', '46', '47'],
};

/** True when a Swedish postcode falls within the installation area. */
export function isInstallationArea(
  postcode: string,
  area: InstallationArea = DEFAULT_INSTALLATION_AREA,
): boolean {
  const pc = (postcode ?? '').replace(/\s+/g, '');
  if (!/^\d{3,5}$/.test(pc)) return false;
  return area.prefixes.some((p) => pc.startsWith(p));
}
