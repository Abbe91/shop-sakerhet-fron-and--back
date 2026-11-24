import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Konfigurator' };

// TODO(sakerhetab): live configurator (model, mått, godstjocklek, öppningsbart, lås,
// antal) with live SVG preview and server-side pricing — built in Phase 4.
export default function KonfiguratorPage() {
  return (
    <PagePlaceholder
      title="Konfigurera ditt galler"
      description="Välj modell, ange bredd och höjd, godstjocklek, öppningsbart och lås. Du ser priset inkl. och exkl. moms direkt, med en live-förhandsvisning av gallret."
      phase="fas 4"
    />
  );
}
