import AdminPlaceholder from '@/components/admin/AdminPlaceholder';
export const dynamic = 'force-dynamic';
export default function Page() {
  return <AdminPlaceholder title="Fakturor & betalningar" note="Fakturor (nummerserie, PDF, status), Stripe- och manuella betalningar, återbetalningar samt SIE4/CSV-export." />;
}
