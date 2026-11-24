import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Vanliga frågor' };

// TODO(sakerhetab): FAQ with real Q&A + FAQ schema, admin-editable content — Phase 8.
export default function FaqPage() {
  return (
    <PagePlaceholder
      title="Vanliga frågor"
      description="Svar på de vanligaste frågorna om måttbeställda fönstergaller, pris, ritningsgodkännande, leverans och garanti."
      phase="fas 8"
    />
  );
}
