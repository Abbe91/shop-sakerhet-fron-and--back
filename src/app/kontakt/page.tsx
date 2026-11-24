import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Kontakt' };

// TODO(sakerhetab): contact page (form + info@sakerhetab.se, 031-21 05 10) — Phase 8.
export default function KontaktPage() {
  return (
    <PagePlaceholder
      title="Kontakt"
      description="Hör av dig på info@sakerhetab.se eller 031-21 05 10. Montering erbjuds i Göteborgsområdet, leverans i hela Sverige."
      phase="fas 8"
    />
  );
}
