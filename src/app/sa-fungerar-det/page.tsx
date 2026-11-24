import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Så fungerar det' };

// TODO(sakerhetab): full "mät → konfigurera → godkänn ritning → leverans" guide — Phase 4.
export default function SaFungerarDetPage() {
  return (
    <PagePlaceholder
      title="Så fungerar det"
      description="Mät fönstret, konfigurera gallret och få ett pris. Vi tar fram en produktionsritning som du godkänner innan tillverkning. Efter betalning tillverkas och levereras gallret, cirka 4 veckor."
      phase="fas 4"
    />
  );
}
