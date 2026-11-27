import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SignOutButton from '@/components/account/SignOutButton';
import NewsletterToggle from '@/components/account/NewsletterToggle';
import { getSessionUser, getMyOrders } from '@/lib/account/queries';
import { getConsentStatus } from '@/lib/marketing/consent';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';

export const metadata: Metadata = { title: 'Mitt konto', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function KontoPage() {
  const user = await getSessionUser();
  if (!user) redirect('/konto/logga-in');

  const orders = await getMyOrders(user.email);
  const consent = await getConsentStatus(user.email);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-white">Mitt konto</h1>
          <p className="text-muted-foreground text-sm mt-1">{user.email}</p>
        </div>
        <SignOutButton />
      </div>

      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Mina ordrar</h2>
      {orders.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <p className="text-muted-foreground mb-6">Du har inga ordrar än.</p>
          <Button asChild><Link href="/konfigurator">Konfigurera ett galler <ArrowRight className="w-4 h-4" /></Link></Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.orderNumber}>
              <Link
                href={`/konto/order/${o.orderNumber}`}
                className="flex items-center justify-between rounded-lg border border-border bg-card p-4 hover:border-primary transition-colors"
              >
                <div>
                  <div className="font-mono text-white">{o.orderNumber}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{ORDER_STATUS_LABEL_SV[o.status]}</div>
                </div>
                <div className="text-right">
                  <div className="text-white font-bold">{formatKronor(o.totalOre)}</div>
                  <div className="text-xs text-primary mt-0.5">Visa →</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-10">
        <NewsletterToggle subscribed={consent === 'subscribed'} />
      </div>
    </div>
  );
}
