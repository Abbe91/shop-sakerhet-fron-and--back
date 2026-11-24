import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Integritetspolicy' };

// REVIEW: legal — GDPR-policy skrivs som utkast och granskas av människa i fas 8.
// TODO(sakerhetab): full GDPR privacy policy (draft) — Phase 8.
export default function IntegritetspolicyPage() {
  return (
    <PagePlaceholder
      title="Integritetspolicy"
      description="Så behandlar vi dina personuppgifter enligt GDPR. Fullständig policy publiceras här."
      phase="fas 8"
    />
  );
}
