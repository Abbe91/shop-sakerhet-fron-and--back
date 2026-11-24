import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Begär offert' };

// TODO(sakerhetab): quote form for models K/S and out-of-range configs, plus /designa
// design import — built in Phase 4. Admin converts quotes to orders in Phase 6.
export default function OffertPage() {
  return (
    <PagePlaceholder
      title="Begär offert"
      description="För modell K (egendesignat) och S (smidesgaller), samt mått utanför standard, lämnar du en offertförfrågan. Du kan även importera en design från sakerhetab.se/designa."
      phase="fas 4"
    />
  );
}
