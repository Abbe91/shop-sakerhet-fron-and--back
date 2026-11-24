import type { Metadata } from 'next';
import PagePlaceholder from '@/components/PagePlaceholder';

export const metadata: Metadata = { title: 'Returpolicy' };

// REVIEW: legal — returpolicy skrivs som utkast och granskas av människa i fas 8.
// TODO(sakerhetab): returns/complaints page — note made-to-measure goods are exempt from
// the 14-day ångerrätt; reklamationsrätt enligt konsumentköplagen gäller — Phase 8.
export default function ReturpolicyPage() {
  return (
    <PagePlaceholder
      title="Returpolicy"
      description="Måttbeställda galler är specialtillverkade och omfattas inte av 14 dagars ångerrätt. Reklamationsrätt enligt konsumentköplagen gäller. Fullständig policy publiceras här."
      phase="fas 8"
    />
  );
}
