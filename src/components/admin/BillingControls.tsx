'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, RefreshCw, FilePlus, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { syncPaymentWithStripe, syncAllPendingStripe } from '@/lib/admin/actions';
import { markPaidManual, backfillDocuments } from '@/lib/admin/billingActions';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

export function BillingToolbar() {
  const router = useRouter();
  const [busy, setBusy] = useState<'' | 'sync' | 'backfill'>('');

  async function syncAll() {
    setBusy('sync');
    const res = await syncAllPendingStripe();
    setBusy('');
    if (res.ok) { toast.success(`Synk klar: ${res.paid} av ${res.synced} markerade som betalda.`); router.refresh(); }
    else toast.error(res.error);
  }
  async function backfill() {
    setBusy('backfill');
    const res = await backfillDocuments();
    setBusy('');
    if (res.ok) { toast.success(res.created > 0 ? `${res.created} dokument skapade.` : 'Alla ordrar har redan dokument.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={syncAll} disabled={busy !== ''}>
        {busy === 'sync' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Synka alla väntande
      </Button>
      <Button variant="outline" size="sm" onClick={backfill} disabled={busy !== ''}>
        {busy === 'backfill' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus className="w-4 h-4" />} Backfilla dokument
      </Button>
    </div>
  );
}

export function PaymentSyncButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function sync() {
    setBusy(true);
    const res = await syncPaymentWithStripe(orderId);
    setBusy(false);
    if (res.ok) { toast.success('Synkad som betald.'); router.refresh(); }
    else toast.error(res.error);
  }
  return (
    <Button variant="ghost" size="sm" onClick={sync} disabled={busy} title="Synka med Stripe">
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
    </Button>
  );
}

const METHODS = [['bankgiro', 'Bankgiro'], ['swish', 'Swish'], ['card', 'Kort'], ['klarna', 'Klarna'], ['cash', 'Kontant'], ['invoice', 'Faktura']] as const;

export function MarkPaidButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('bankgiro');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const res = await markPaidManual({ orderId, method, date, note });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Markerad som betald.'); setOpen(false); router.refresh(); }
    else toast.error(res.error);
  }

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}><CheckCircle2 className="w-4 h-4" /> Markera som betald</Button>;

  return (
    <div className="rounded-xl border border-border bg-background/50 p-3 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="text-xs text-muted-foreground">Betalsätt</span>
          <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block"><span className="text-xs text-muted-foreground">Datum</span><input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notering (valfri)" />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Avbryt</Button>
        <Button size="sm" onClick={submit} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara'}</Button>
      </div>
    </div>
  );
}
