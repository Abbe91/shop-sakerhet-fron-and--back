'use client';

import { buildPreview, type PreviewPattern } from '@/lib/configurator/preview';

/**
 * Live SVG preview of the grille. The viewBox equals the grille size in mm, so the
 * preview scales with the entered dimensions. Decorative (aria-hidden); the numeric
 * configuration is the source of truth for the customer.
 */
export default function GrillePreview({
  pattern,
  widthMm,
  heightMm,
}: {
  pattern: PreviewPattern;
  widthMm: number;
  heightMm: number;
}) {
  const safeW = Math.max(1, widthMm);
  const safeH = Math.max(1, heightMm);
  const { border, holes } = buildPreview(pattern, safeW, safeH);

  return (
    <div className="w-full">
      <div
        className="relative w-full rounded-lg border border-border bg-card p-4"
        style={{ aspectRatio: `${safeW} / ${safeH}` }}
      >
        <svg
          viewBox={`0 0 ${safeW} ${safeH}`}
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <rect x="0" y="0" width={safeW} height={safeH} rx={border * 0.3} fill="#454d56" />
          {holes.map((h, i) => (
            <rect
              key={i}
              x={h.x}
              y={h.y}
              width={h.width}
              height={h.height}
              rx={Math.min(h.width, h.height) * 0.08}
              fill="#0c0c0c"
            />
          ))}
        </svg>
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>Bredd: {widthMm} mm</span>
        <span>Höjd: {heightMm} mm</span>
      </div>
    </div>
  );
}
