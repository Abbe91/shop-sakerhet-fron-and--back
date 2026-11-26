'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { changeOrderStatus, markOrderPaidManual, addOrderNote, syncPaymentWithStripe } from '@/lib/admin/actions';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import type { OrderStatus } from '@/lib/orders/stateMachine';

export default function OrderActions({
  orderId,
  status,
  allowed,
}: {
  orderId: string;
  status: OrderStatus;
  allowed: OrderStatus[];
}) {
  const router = useRouter();
  const [to, setTo] = useState<string>(allowed[0] ?? '');
  const [note, setNote] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, key: string) {
    setBusy(key);
    setError(null);
    const res = await fn();
    setBusy(null);
    if (res.ok) { toast.success('Klart.'); router.refresh(); }
    else { setError(res.error ?? 'Något gick fel.'); toast.error(res.error ?? 'Något gick fel.'); }
  }

  const canMarkPaid = status === 'awaiting_payment' || status === 'invoiced';

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canMarkPaid && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => run(() => markOrderPaidManual(orderId), 'paid')} disabled={busy !== null}>
            {busy === 'paid' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Markera som betald → produktion
          </Button>
          <Button variant="outline" onClick={() => run(() => syncPaymentWithStripe(orderId), 'sync')} disabled={busy !== null}>
            {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Synka betalning med Stripe
          </Button>
        </div>
      )}

      {allowed.length > 0 && (
        <div className="space-y-2">
          <label className="text-xs text-muted-foreground">Ändra status</label>
          <div className="flex flex-wrap gap-2">
            <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-md border border-input bg-background px-3 py-2 text-sm">
              {allowed.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABEL_SV[s]}</option>)}
            </select>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notering (valfritt)" className="flex-1 min-w-[160px] rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <Button variant="outline" onClick={() => run(() => changeOrderStatus(orderId, to, note), 'status')} disabled={busy !== null || !to}>
              {busy === 'status' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Ändra
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Intern anteckning</label>
        <div className="flex gap-2">
          <input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Lägg till anteckning" className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" />
          <Button variant="outline" onClick={() => run(async () => { const r = await addOrderNote(orderId, adminNote); if (r.ok) setAdminNote(''); return r; }, 'note')} disabled={busy !== null || !adminNote.trim()}>
            {busy === 'note' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Spara
          </Button>
        </div>
      </div>
    </div>
  );
}
