'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { setOccasionEnabled, updateOccasion, deleteOccasion, createCustomOccasion } from '@/lib/admin/occasionActions';

const field = 'rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

export function OccasionRowControls({ occKey, enabled, remindDays, custom }: { occKey: string; enabled: boolean; remindDays: number; custom: boolean }) {
  const router = useRouter();
  const [days, setDays] = useState(String(remindDays));
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    setBusy(true); const res = await fn(); setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Klart.'); router.refresh(); } else toast.error(res.error ?? 'Fel.');
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <label className="flex items-center gap-1 text-[11px] text-muted-foreground">Påminn
        <input type="number" value={days} onChange={(e) => setDays(e.target.value)} onBlur={() => Number(days) !== remindDays && run(() => updateOccasion({ key: occKey, remindDays: Number(days) || 0 }))} className={`${field} w-14`} /> d
      </label>
      <button type="button" disabled={busy} onClick={() => run(() => setOccasionEnabled(occKey, !enabled))} className={`rounded-full border px-2.5 py-0.5 text-xs ${enabled ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-white/10 text-muted-foreground border-white/15'}`}>{enabled ? 'På' : 'Av'}</button>
      {custom && <button type="button" disabled={busy} onClick={() => run(() => deleteOccasion(occKey))} className="text-muted-foreground hover:text-destructive">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}</button>}
    </div>
  );
}

export function AddOccasion() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const res = await createCustomOccasion({ name, date, remindDays: 30, templateKey: 'nyhet' });
    setBusy(false);
    if (res.ok) { toast.success('Tillagt.'); setName(''); setDate(''); setOpen(false); router.refresh(); } else toast.error(res.error);
  }

  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Lägg till tillfälle</Button>;
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3">
      <label className="block"><span className="text-xs text-muted-foreground">Namn</span><input className={`${field} block`} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block"><span className="text-xs text-muted-foreground">Datum</span><input type="date" className={`${field} block`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <Button size="sm" onClick={save} disabled={busy || !name.trim() || !date}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara'}</Button>
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Avbryt</Button>
    </div>
  );
}
