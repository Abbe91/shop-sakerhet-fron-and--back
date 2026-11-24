import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Garanti' };

// TODO(sakerhetab): full warranty page (3 års garanti) — Phase 8.
export default function GarantiPage() {
  return (
    <PagePlaceholder
      title="Garanti"
      description="Vi lämnar 3 års garanti på våra fönstergaller. Fullständiga garantivillkor publiceras här."
      phase="fas 8"
    />
  );
}
