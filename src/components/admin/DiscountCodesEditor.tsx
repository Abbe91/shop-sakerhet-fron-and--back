'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { upsertDiscountCode, deleteDiscountCode } from '@/lib/admin/shippingActions';
import type { DiscountCode } from '@/lib/admin/shipping';

const field = 'w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const lbl = 'block text-[11px] text-muted-foreground mb-0.5';

type Draft = {
  code: string; kind: 'percent' | 'fixed'; value: string;
  customerScope: 'any' | 'private' | 'business'; validFrom: string; validUntil: string; usageLimit: string; isActive: boolean;
};

function toDraft(d?: DiscountCode): Draft {
  return {
    code: d?.code ?? '', kind: d?.kind ?? 'percent',
    value: d ? (d.kind === 'fixed' ? String(Math.round(d.value / 100)) : String(d.value)) : '',
    customerScope: d?.customerScope ?? 'any',
    validFrom: d?.validFrom ? d.validFrom.slice(0, 10) : '', validUntil: d?.validUntil ? d.validUntil.slice(0, 10) : '',
    usageLimit: d?.usageLimit != null ? String(d.usageLimit) : '', isActive: d?.isActive ?? true,
  };
}

function CodeCard({ code, onSaved }: { code?: DiscountCode; onSaved: () => void }) {
  const isNew = !code;
  const [d, setD] = useState<Draft>(toDraft(code));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    const raw = Number(d.value) || 0;
    const res = await upsertDiscountCode({
      id: code?.id,
      code: d.code.trim(),
      kind: d.kind,
      value: d.kind === 'fixed' ? Math.round(raw * 100) : Math.round(raw),
      customerScope: d.customerScope,
      validFrom: d.validFrom || null,
      validUntil: d.validUntil || null,
      usageLimit: d.usageLimit.trim() === '' ? null : Number(d.usageLimit),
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
    const res = await deleteDiscountCode(code!.id);
    setBusy(false);
    setConfirm(false);
    if (res.ok) { toast.success(res.message ?? 'Borttagen.'); onSaved(); }
    else toast.error(res.error);
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label><span className={lbl}>Kod</span><input className={`${field} font-mono uppercase`} value={d.code} onChange={(e) => set('code', e.target.value)} placeholder="VARD2026" /></label>
        <label><span className={lbl}>Typ</span>
          <select className={field} value={d.kind} onChange={(e) => set('kind', e.target.value as Draft['kind'])}>
            <option value="percent">Procent</option>
            <option value="fixed">Fast (kr)</option>
          </select>
        </label>
        <label><span className={lbl}>{d.kind === 'percent' ? 'Värde (%)' : 'Värde (kr)'}</span><input type="number" className={field} value={d.value} onChange={(e) => set('value', e.target.value)} /></label>
        <label><span className={lbl}>Gäller</span>
          <select className={field} value={d.customerScope} onChange={(e) => set('customerScope', e.target.value as Draft['customerScope'])}>
            <option value="any">Alla</option>
            <option value="private">Privat</option>
            <option value="business">Företag</option>
          </select>
        </label>
        <label><span className={lbl}>Giltig från</span><input type="date" className={field} value={d.validFrom} onChange={(e) => set('validFrom', e.target.value)} /></label>
        <label><span className={lbl}>Giltig till</span><input type="date" className={field} value={d.validUntil} onChange={(e) => set('validUntil', e.target.value)} /></label>
        <label><span className={lbl}>Användningsgräns</span><input type="number" className={field} value={d.usageLimit} onChange={(e) => set('usageLimit', e.target.value)} placeholder="∞" /></label>
        {!isNew && <div><span className={lbl}>Använd</span><div className="px-2 py-1.5 text-sm text-gray-300">{code!.usedCount} ggr</div></div>}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
          <input type="checkbox" checked={d.isActive} onChange={(e) => set('isActive', e.target.checked)} className="h-4 w-4 accent-primary" /> Aktiv
        </label>
        <div className="flex items-center gap-2">
          {!isNew && <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} disabled={busy} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>}
          <Button variant={isNew ? 'default' : 'outline'} size="sm" onClick={save} disabled={busy || d.code.trim().length < 2}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : isNew ? <><Plus className="w-4 h-4" /> Lägg till</> : 'Spara'}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Ta bort rabattkoden?"
        description="Koden tas bort permanent och går inte längre att lösa in."
        confirmLabel="Ta bort"
        destructive
        pending={busy}
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
    </div>
  );
}

export default function DiscountCodesEditor({ codes }: { codes: DiscountCode[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Rabattkoderna hanteras här. Inlösen i kassan aktiveras i ett senare steg (TODO).</p>
      {codes.map((c) => <CodeCard key={c.id} code={c} onSaved={refresh} />)}
      <div>
        <h3 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Ny rabattkod</h3>
        <CodeCard onSaved={refresh} />
      </div>
    </div>
  );
}
