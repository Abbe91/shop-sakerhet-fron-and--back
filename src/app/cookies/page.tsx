import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Cookies' };

// TODO(sakerhetab): cookie policy + consent banner (analytics/marketing off until
// consent) — Phase 8. Marked <!-- REVIEW: legal -->.
export default function CookiesPage() {
  return (
    <PagePlaceholder
      title="Cookies"
      description="Vår cookiepolicy och inställningar för samtycke. Analys och marknadsföring är avstängda tills du samtycker."
      phase="fas 8"
    />
  );
}
