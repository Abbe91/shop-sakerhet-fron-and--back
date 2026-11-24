import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Modeller' };

// TODO(sakerhetab): full model pages (A, B, C, D, K, S) built in Phase 4 (storefront).
export default function ModellerPage() {
  return (
    <PagePlaceholder
      title="Våra modeller"
      description="Här presenterar vi modell A, B, C, D, K och S med bilder, godstjocklekar, tillval och från-pris. Varje galler tillverkas efter dina mått."
      phase="fas 4"
    />
  );
}
