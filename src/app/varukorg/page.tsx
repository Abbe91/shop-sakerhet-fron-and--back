import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Varukorg' };

// TODO(sakerhetab): cart with configuration snapshots + server-computed prices — Phase 5.
export default function VarukorgPage() {
  return (
    <PagePlaceholder
      title="Varukorg"
      description="Din varukorg med sparade konfigurationer och pris. Härifrån går du vidare till kassan (privat eller företag), frakt och orderbekräftelse."
      phase="fas 5"
    />
  );
}
