import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Köpvillkor' };

// REVIEW: legal — köpvillkor skrivs som utkast och granskas av människa i fas 8.
// Måttbeställda varor undantas 14 dagars ångerrätt (Distansavtalslagen 2 kap. 11 § p.3).
// TODO(sakerhetab): full terms incl. ångerrätt-undantag + godkännande i kassan — Phase 8.
export default function KopvillkorPage() {
  return (
    <PagePlaceholder
      title="Köpvillkor"
      description="Villkor för köp av måttbeställda fönstergaller, inklusive undantaget från ångerrätten för specialtillverkade varor. Fullständiga villkor publiceras här."
      phase="fas 8"
    />
  );
}
