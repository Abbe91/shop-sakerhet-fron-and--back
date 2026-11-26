'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { setCustomerNotes, setCustomerInvoicing } from '@/lib/admin/customerActions';

export function CustomerNotes({ id, notes }: { id: string; notes: string }) {
  const router = useRouter();
  const [value, setValue] = useState(notes);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const res = await setCustomerNotes(id, value);
    setBusy(false);
    if (res.ok) { toast.success('Anteckningar sparade.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }

  return (
    <div className="space-y-2">
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={4}
        placeholder="Interna anteckningar om kunden…"
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      />
      <Button variant="outline" size="sm" onClick={save} disabled={busy || value === notes}>
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Spara anteckningar'}
      </Button>
    </div>
  );
}

export function InvoiceControl({ id, enabled, termsDays }: { id: string; enabled: boolean; termsDays: number }) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [days, setDays] = useState(String(termsDays));
  const [busy, setBusy] = useState(false);

  const dirty = on !== enabled || Number(days) !== termsDays;

  async function save() {
    setBusy(true);
    const res = await setCustomerInvoicing(id, on, Number(days) || 0);
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparat.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4 rounded border-input bg-background accent-primary" />
        Tillåt fakturaköp (B2B, 30 dagar netto)
      </label>
      <div className="flex items-center gap-2">
        <label className="text-sm text-muted-foreground">Betalningsvillkor</label>
        <input type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} disabled={!on} className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm disabled:opacity-50" />
        <span className="text-sm text-muted-foreground">dagar</span>
      </div>
      <Button variant="outline" size="sm" onClick={save} disabled={busy || !dirty}>
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Spara fakturavillkor'}
      </Button>
      <p className="text-[11px] text-muted-foreground">Gäller alla ordrar från samma e-postadress.</p>
    </div>
  );
}
