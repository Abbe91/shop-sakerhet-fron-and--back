import { listShippingRules, listDiscountCodes } from '@/lib/admin/shipping';
import ShippingRulesEditor from '@/components/admin/ShippingRulesEditor';
import DiscountCodesEditor from '@/components/admin/DiscountCodesEditor';
import PageHeader from '@/components/admin/ui/PageHeader';
import Tabs from '@/components/admin/ui/Tabs';

export const dynamic = 'force-dynamic';

export default async function AdminShipping({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = searchParams.tab === 'discounts' ? 'discounts' : 'shipping';
  const [rules, codes] = await Promise.all([listShippingRules(), listDiscountCodes()]);

  return (
    <div className="max-w-4xl">
      <PageHeader title="Frakt & rabatter" subtitle="Fraktregler (vikt/postnummer/storlek) och rabattkoder — ändringar loggas." />

      <div className="mb-4">
        <Tabs items={[
          { href: '/admin/shipping?tab=shipping', label: 'Fraktregler', active: tab === 'shipping' },
          { href: '/admin/shipping?tab=discounts', label: 'Rabattkoder', active: tab === 'discounts' },
        ]} />
      </div>

      {tab === 'shipping' ? <ShippingRulesEditor rules={rules} /> : <DiscountCodesEditor codes={codes} />}
    </div>
  );
}
