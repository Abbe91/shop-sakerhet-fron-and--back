'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RadgivningSkickatPage() {
  const nr = useSearchParams().get('nr');
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
      <CheckCircle2 className="w-12 h-12 text-primary mx-auto mb-4" />
      <h1 className="text-2xl font-black text-white mb-3">Tack – vi hör av oss!</h1>
      <p className="text-muted-foreground mb-6">
        Vi har tagit emot din förfrågan {nr && <span className="text-white font-mono">{nr}</span>} och kontaktar dig inom kort
        för att gå igenom mått och detaljer. Du har inte betalat något.
      </p>
      <Button asChild variant="outline"><Link href="/">Till startsidan</Link></Button>
    </div>
  );
}
