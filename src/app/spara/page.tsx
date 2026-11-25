'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SparaPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('order') ?? '');
  const [email, setEmail] = useState('');

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) return;
    router.push(`/order/${encodeURIComponent(orderNumber.trim())}?email=${encodeURIComponent(email.trim())}`);
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl font-black text-white mb-3">Spåra din order</h1>
      <p className="text-muted-foreground mb-8">Ange ordernummer och e-postadressen du använde vid beställningen.</p>
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block"><span className="text-xs text-muted-foreground">Ordernummer</span>
          <input className={field} value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="SAK-2026-000123" required /></label>
        <label className="block"><span className="text-xs text-muted-foreground">E-post</span>
          <input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <Button type="submit" size="lg">Visa order <ArrowRight className="w-4 h-4" /></Button>
      </form>
    </div>
  );
}
