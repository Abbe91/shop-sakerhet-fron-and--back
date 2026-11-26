'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { setQuotePrice, updateQuoteSpec, changeQuoteStatus, sendConfirmLink, sendQuoteEmail, sendPaymentRequest, convertToOrder } from '@/lib/admin/quoteActions';
import { oreToKronor } from '@/lib/money';

const STATUSES: Record<string, string[]> = {
  consultation: ['new', 'contacted', 'agreed', 'awaiting_payment', 'paid', 'converted', 'closed'],
  quote: ['new', 'priced', 'sent', 'accepted', 'converted', 'declined', 'expired'],
};

export default function QuoteActions({
  id,
  kind,
  status,
  priceInclOre,
  spec,
  specConfirmed,
  converted,
}: {
  id: string;
  kind: string;
  status: string;
  priceInclOre: number | null;
  spec: { widthMm: number; heightMm: number; thicknessMm: number; quantity: number } | null;
  specConfirmed: boolean;
  converted: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [priceKr, setPriceKr] = useState(priceInclOre != null ? String(Math.round(oreToKronor(priceInclOre))) : '');
  const [w, setW] = useState(spec?.widthMm ?? 1000);
  const [h, setH] = useState(spec?.heightMm ?? 1000);
  const [t, setT] = useState(spec?.thicknessMm ?? 6);
  const [qty, setQty] = useState(spec?.quantity ?? 1);
  const [newStatus, setNewStatus] = useState(status);

  async function run(fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, key: string) {
    setBusy(key); setErr(null); setMsg(null);
    const res = await fn();
    setBusy(null);
    if (res.ok) { setMsg(res.message ?? 'Klart.'); toast.success(res.message ?? 'Klart.'); router.refresh(); }
    else { setErr(res.error ?? 'Något gick fel.'); toast.error(res.error ?? 'Något gick fel.'); }
  }

  const field = 'rounded-md border border-input bg-background px-2 py-1.5 text-sm w-full';

  return (
    <div className="space-y-5">
      {msg && <p className="text-sm text-primary">{msg}</p>}
      {err && <p className="text-sm text-destructive">{err}</p>}

      {/* Price */}
      <div>
        <label className="text-xs text-muted-foreground block mb-1">Pris (kr inkl. moms)</label>
        <div className="flex gap-2">
          <input type="number" value={priceKr} onChange={(e) => setPriceKr(e.target.value)} className={field} />
          <Button variant="outline" onClick={() => run(() => setQuotePrice(id, Number(priceKr) * 100), 'price')} disabled={busy !== null}>
            {busy === 'price' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Spara
          </Button>
        </div>
      </div>

      {/* Edit spec */}
      {spec && (
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Justera mått (räknar om pris)</label>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <input type="number" value={w} onChange={(e) => setW(Number(e.target.value))} className={field} placeholder="Bredd" />
            <input type="number" value={h} onChange={(e) => setH(Number(e.target.value))} className={field} placeholder="Höjd" />
            <input type="number" value={t} onChange={(e) => setT(Number(e.target.value))} className={field} placeholder="Tjocklek" />
            <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} className={field} placeholder="Antal" />
          </div>
          <Button variant="outline" onClick={() => run(() => updateQuoteSpec(id, { widthMm: w, heightMm: h, thicknessMm: t, quantity: qty }), 'spec')} disabled={busy !== null}>
            {busy === 'spec' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Uppdatera &amp; räkna om
          </Button>
        </div>
      )}

      {/* Status */}
      <div>
        <label className="text-xs text-muted-foreground block mb-1">Status</label>
        <div className="flex gap-2">
          <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className={field}>
            {(STATUSES[kind] ?? STATUSES.quote).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <Button variant="outline" onClick={() => run(() => changeQuoteStatus(id, newStatus), 'status')} disabled={busy !== null}>Ändra</Button>
        </div>
      </div>

      {/* Communication + convert */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
        {kind === 'consultation' ? (
          <Button variant="outline" onClick={() => run(() => sendConfirmLink(id), 'confirm')} disabled={busy !== null}>Skicka bekräftelselänk</Button>
        ) : (
          <Button variant="outline" onClick={() => run(() => sendQuoteEmail(id), 'sendq')} disabled={busy !== null}>Skicka offert</Button>
        )}
        <Button variant="outline" onClick={() => run(() => sendPaymentRequest(id), 'payreq')} disabled={busy !== null}>Skicka betalningsförfrågan</Button>
        <Button
          onClick={() => run(() => convertToOrder(id), 'convert')}
          disabled={busy !== null || converted || (kind === 'consultation' && !specConfirmed)}
          title={kind === 'consultation' && !specConfirmed ? 'Kunden måste bekräfta specifikationen först' : undefined}
        >
          {busy === 'convert' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Konvertera till order
        </Button>
      </div>
      {kind === 'consultation' && !specConfirmed && !converted && (
        <p className="text-[11px] text-muted-foreground">Kunden måste bekräfta specifikationen via bekräftelselänken innan konvertering.</p>
      )}
    </div>
  );
}
