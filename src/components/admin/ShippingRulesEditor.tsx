'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { upsertShippingRule, deleteShippingRule } from '@/lib/admin/shippingActions';
import type { ShippingRule } from '@/lib/admin/shipping';

const field = 'w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const lbl = 'block text-[11px] text-muted-foreground mb-0.5';

type Draft = {
  name: string; postcodePrefix: string; zone: string;
  minWeightG: string; maxWeightG: string; maxLengthMm: string; priceKr: string; sortOrder: string; isActive: boolean;
};

function toDraft(r?: ShippingRule): Draft {
  return {
    name: r?.name ?? '', postcodePrefix: r?.postcodePrefix ?? '', zone: r?.zone ?? '',
    minWeightG: String(r?.minWeightG ?? 0), maxWeightG: r?.maxWeightG != null ? String(r.maxWeightG) : '',
    maxLengthMm: r?.maxLengthMm != null ? String(r.maxLengthMm) : '', priceKr: r ? String(Math.round(r.priceOre / 100)) : '',
    sortOrder: String(r?.sortOrder ?? 0), isActive: r?.isActive ?? true,
  };
}

function RuleCard({ rule, onSaved }: { rule?: ShippingRule; onSaved: () => void }) {
  const isNew = !rule;
  const [d, setD] = useState<Draft>(toDraft(rule));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (k: keyof Draft, v: string | boolean) => setD((p) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    const res = await upsertShippingRule({
      id: rule?.id,
      name: d.name.trim(),
      zone: d.zone.trim(),
      postcodePrefix: d.postcodePrefix.trim(),
      minWeightG: Number(d.minWeightG) || 0,
      maxWeightG: d.maxWeightG.trim() === '' ? null : Number(d.maxWeightG),
      maxLengthMm: d.maxLengthMm.trim() === '' ? null : Number(d.maxLengthMm),
      priceOre: Math.round((Number(d.priceKr) || 0) * 100),
      sortOrder: Number(d.sortOrder) || 0,
      isActive: d.isActive,
    });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message ?? 'Sparad.');
      if (isNew) setD(toDraft());
      onSaved();
    } else toast.error(res.error);
  }

  async function remove() {
    setBusy(true);
    const res = await deleteShippingRule(rule!.id);
    setBusy(false);
    setConfirm(false);
    if (res.ok) { toast.success(res.message ?? 'Borttagen.'); onSaved(); }
    else toast.error(res.error);
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label className="col-span-2"><span className={lbl}>Namn</span><input className={field} value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="t.ex. Hela Sverige" /></label>
        <label><span className={lbl}>Postnr-prefix</span><input className={field} value={d.postcodePrefix} onChange={(e) => set('postcodePrefix', e.target.value)} placeholder="tomt = alla" /></label>
        <label><span className={lbl}>Ordning</span><input type="number" className={field} value={d.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></label>
        <label><span className={lbl}>Min vikt (g)</span><input type="number" className={field} value={d.minWeightG} onChange={(e) => set('minWeightG', e.target.value)} /></label>
        <label><span className={lbl}>Max vikt (g)</span><input type="number" className={field} value={d.maxWeightG} onChange={(e) => set('maxWeightG', e.target.value)} placeholder="∞" /></label>
        <label><span className={lbl}>Max längd (mm)</span><input type="number" className={field} value={d.maxLengthMm} onChange={(e) => set('maxLengthMm', e.target.value)} placeholder="∞" /></label>
        <label><span className={lbl}>Pris (kr ink. moms)</span><input type="number" className={field} value={d.priceKr} onChange={(e) => set('priceKr', e.target.value)} /></label>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
          <input type="checkbox" checked={d.isActive} onChange={(e) => set('isActive', e.target.checked)} className="h-4 w-4 accent-primary" /> Aktiv
        </label>
        <div className="flex items-center gap-2">
          {!isNew && <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} disabled={busy} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>}
          <Button variant={isNew ? 'default' : 'outline'} size="sm" onClick={save} disabled={busy || !d.name.trim()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : isNew ? <><Plus className="w-4 h-4" /> Lägg till</> : 'Spara'}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Ta bort fraktregeln?"
        description="Regeln tas bort permanent och slutar gälla i fraktberäkningen."
        confirmLabel="Ta bort"
        destructive
        pending={busy}
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
    </div>
  );
}

export default function ShippingRulesEditor({ rules }: { rules: ShippingRule[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  return (
    <div className="space-y-4">
      {rules.length === 0 && <p className="text-sm text-muted-foreground">Inga fraktregler. Utan en matchande regel går ordern inte att slutföra till adressen — lägg till minst en.</p>}
      {rules.map((r) => <RuleCard key={r.id} rule={r} onSaved={refresh} />)}
      <div>
        <h3 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Ny fraktregel</h3>
        <RuleCard onSaved={refresh} />
      </div>
    </div>
  );
}
