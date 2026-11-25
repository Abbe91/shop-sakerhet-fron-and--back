/**
 * Live grille preview geometry. Pure & deterministic so it is unit-testable and can run
 * on the client for an instant preview. Coordinates are in millimetres; the SVG viewBox
 * is the actual grille size, so the preview scales with the entered dimensions.
 *
 * This is a representative preview (hole count scales with size), NOT the manufacturing
 * drawing — the production drawing is produced by admin/factory later.
 */
export type PreviewPattern = 'A' | 'B' | 'C' | 'E' | 'F';

export interface PreviewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Preview {
  widthMm: number;
  heightMm: number;
  /** Frame border width in mm. */
  border: number;
  holes: PreviewRect[];
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

// Target cell size (mm) and gap per pattern.
const PATTERN: Record<PreviewPattern, { cellW: number; cellH: number; gap: number }> = {
  A: { cellW: 90, cellH: 90, gap: 24 }, // rutor
  B: { cellW: 160, cellH: 70, gap: 24 }, // liggande rektanglar
  C: { cellW: 70, cellH: 160, gap: 24 }, // stående rektanglar
  E: { cellW: 1_000_000, cellH: 70, gap: 28 }, // horisontella ribbor (full-width bars)
  F: { cellW: 70, cellH: 1_000_000, gap: 28 }, // vertikala ribbor (full-height bars)
};

const MAX_PER_AXIS = 24; // keep the rect count sane for very large grilles

export function buildPreview(
  pattern: PreviewPattern,
  widthMm: number,
  heightMm: number,
): Preview {
  const border = clamp(Math.min(widthMm, heightMm) * 0.06, 25, 80);
  const innerW = Math.max(0, widthMm - 2 * border);
  const innerH = Math.max(0, heightMm - 2 * border);

  const { cellW, cellH, gap } = PATTERN[pattern];

  const cols = clamp(Math.round(innerW / (cellW + gap)) || 1, 1, MAX_PER_AXIS);
  const rows = clamp(Math.round(innerH / (cellH + gap)) || 1, 1, MAX_PER_AXIS);

  const actualW = (innerW - (cols - 1) * gap) / cols;
  const actualH = (innerH - (rows - 1) * gap) / rows;

  const holes: PreviewRect[] = [];
  if (actualW > 0 && actualH > 0) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        holes.push({
          x: border + c * (actualW + gap),
          y: border + r * (actualH + gap),
          width: actualW,
          height: actualH,
        });
      }
    }
  }

  return { widthMm, heightMm, border, holes };
}
