/**
 * Estimate the shipped weight of a steel grille. Pure & testable. Grilles are cut from
 * a steel plate with holes removed, so we apply a fill factor to the solid-plate mass.
 * Used only for table-rate shipping bands — not a precise manufacturing figure.
 */
const STEEL_DENSITY_KG_M3 = 7850;
const FILL_FACTOR = 0.65; // ~65% of the plate remains after holes are cut

export function estimateWeightGrams(
  widthMm: number,
  heightMm: number,
  thicknessMm: number,
  quantity: number,
): number {
  const areaM2 = (widthMm * heightMm) / 1_000_000;
  const volumeM3 = areaM2 * (thicknessMm / 1000);
  const massKg = volumeM3 * STEEL_DENSITY_KG_M3 * FILL_FACTOR;
  return Math.round(massKg * 1000) * quantity;
}
