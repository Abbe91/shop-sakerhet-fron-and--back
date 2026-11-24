import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Om oss' };

// TODO(sakerhetab): about page (dotterbolag till MSXTRA, sedan 1990, Börjessons Plåt) — Phase 8.
export default function OmOssPage() {
  return (
    <PagePlaceholder
      title="Om oss"
      description="Säkerhetab tillverkar måttbeställda fönstergaller i stål. Dotterbolag till MSXTRA med erfarenhet sedan 1990, tillverkat i Sverige tillsammans med Börjessons Plåt."
      phase="fas 8"
    />
  );
}
