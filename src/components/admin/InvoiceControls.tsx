'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { setInvoiceStatus, createInvoice } from '@/lib/admin/invoiceActions';

const STATUSES = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];

export function InvoiceStatusControl({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const res = await setInvoiceStatus(id, value);
    setBusy(false);
    if (res.ok) { toast.success('Status uppdaterad.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }

  return (
    <div className="flex items-center gap-1.5">
      <select value={value} onChange={(e) => setValue(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1 text-xs">
        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <Button variant="outline" size="sm" onClick={save} disabled={busy}>{busy ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Spara'}</Button>
    </div>
  );
}

export function CreateInvoiceButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    const res = await createInvoice(orderId);
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Faktura skapad.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }
  return <Button variant="outline" onClick={create} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Skapa faktura</Button>;
}
