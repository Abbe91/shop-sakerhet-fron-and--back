import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Leverans & frakt' };

// TODO(sakerhetab): delivery & shipping page (frakt beräknas, ~4 veckor, hela Sverige) — Phase 8.
export default function LeveransPage() {
  return (
    <PagePlaceholder
      title="Leverans & frakt"
      description="Leverans sker i hela Sverige, cirka 4 veckor efter godkänd ritning och betalning. Frakt beräknas utifrån storlek och vikt i kassan."
      phase="fas 8"
    />
  );
}
