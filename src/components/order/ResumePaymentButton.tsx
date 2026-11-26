'use client';

import { useState } from 'react';
import { Loader2, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resumeStripePayment } from '@/lib/orders/payActions';

export default function ResumePaymentButton({ orderNumber, email }: { orderNumber: string; email: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setPending(true);
    setError(null);
    const res = await resumeStripePayment(orderNumber, email);
    if (res.ok) {
      window.location.href = res.redirectUrl;
      return;
    }
    setPending(false);
    setError(res.error);
  }

  return (
    <div>
      <Button onClick={pay} disabled={pending}>
        {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />} Slutför betalning
      </Button>
      {error && <p className="text-sm text-destructive mt-2">{error}</p>}
    </div>
  );
}
