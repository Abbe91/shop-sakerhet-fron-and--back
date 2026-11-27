import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';
import { confirmDoubleOptIn } from '@/lib/marketing/consent';

export const metadata: Metadata = { title: 'Bekräfta prenumeration', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ConfirmNewsletter({ params }: { params: { token: string } }) {
  const res = await confirmDoubleOptIn(params.token);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
      {res.ok ? (
        <>
          <CheckCircle2 className="w-12 h-12 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-black text-white mb-2">Tack – prenumerationen är bekräftad!</h1>
          <p className="text-muted-foreground">Du får nu erbjudanden och nyheter från Säkerhetab via e-post. Du kan avregistrera dig när som helst via länken i varje utskick.</p>
        </>
      ) : (
        <>
          <XCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-2xl font-black text-white mb-2">Länken är ogiltig eller redan använd</h1>
          <p className="text-muted-foreground">Prova att anmäla dig igen i sidfoten, eller kontakta oss om problemet kvarstår.</p>
        </>
      )}
      <Link href="/" className="mt-6 inline-block text-primary hover:underline">Till startsidan →</Link>
    </div>
  );
}
