import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';
import { unsubscribeByToken } from '@/lib/marketing/consent';
import { markCampaignUnsubscribed } from '@/lib/marketing/send';
import ResubscribeButton from '@/components/ResubscribeButton';

export const metadata: Metadata = { title: 'Avprenumeration', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Unsubscribe({ params, searchParams }: { params: { token: string }; searchParams: { c?: string } }) {
  const res = await unsubscribeByToken(params.token);
  if (res.ok && res.email && searchParams.c) await markCampaignUnsubscribed(searchParams.c, res.email);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
      {res.ok ? (
        <>
          <CheckCircle2 className="w-12 h-12 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-black text-white mb-2">Du är avregistrerad</h1>
          <p className="text-muted-foreground">Du får inga fler marknadsföringsutskick från Säkerhetab. Orderbekräftelser och annan viktig information om dina köp påverkas inte.</p>
          <ResubscribeButton token={params.token} />
        </>
      ) : (
        <>
          <XCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-2xl font-black text-white mb-2">Länken är ogiltig</h1>
          <p className="text-muted-foreground">Kontakta oss så hjälper vi dig att avregistrera din adress.</p>
        </>
      )}
      <div className="mt-6"><Link href="/" className="text-primary hover:underline">Till startsidan →</Link></div>
    </div>
  );
}
