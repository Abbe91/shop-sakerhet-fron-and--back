import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/admin/auth';
import { getCampaign, listActiveDiscounts, getRecipientStats, getCampaignAttribution } from '@/lib/admin/campaigns';
import { listSegments } from '@/lib/admin/segments';
import { getPreviewBase } from '@/lib/marketing/send';
import PageHeader from '@/components/admin/ui/PageHeader';
import CampaignEditor from '@/components/admin/CampaignEditor';

export const dynamic = 'force-dynamic';

export default async function CampaignPage({ params }: { params: { id: string } }) {
  await requireRole(['owner', 'admin']);
  const [campaign, segments, discounts, previewBase] = await Promise.all([
    getCampaign(params.id), listSegments(), listActiveDiscounts(), getPreviewBase(),
  ]);
  if (!campaign) notFound();
  const started = campaign.status === 'sent' || campaign.status === 'sending';
  const [stats, attribution] = started
    ? await Promise.all([getRecipientStats(params.id), getCampaignAttribution(params.id)])
    : [null, null];

  return (
    <div className="max-w-5xl">
      <Link href="/admin/kampanjer" className="text-sm text-muted-foreground hover:text-white">← Kampanjer</Link>
      <div className="mt-2">
        <PageHeader title={campaign.name} subtitle="Bygg, förhandsgranska och skicka din kampanj." />
      </div>
      <CampaignEditor
        campaign={campaign}
        segments={segments.map((s) => ({ id: s.id, name: s.name, eligible: s.eligible }))}
        discounts={discounts}
        previewBase={previewBase}
        stats={stats}
        attribution={attribution}
      />
    </div>
  );
}
