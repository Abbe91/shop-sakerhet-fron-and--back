'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { saveSegment, deleteSegment } from '@/lib/admin/segmentActions';
import type { Segment } from '@/lib/admin/segments';
import type { SegmentCriteria } from '@/lib/marketing/segment';

const field = 'w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

interface Draft { id?: string; name: string; description: string; type: string; prefixes: string; minOrders: string; maxOrders: string; withinDays: string; neverOrdered: boolean; consultationNoOrder: boolean; tags: string }

function emptyDraft(): Draft { return { name: '', description: '', type: 'any', prefixes: '', minOrders: '', maxOrders: '', withinDays: '', neverOrdered: false, consultationNoOrder: false, tags: '' }; }
function toDraft(s: Segment): Draft {
  const c = s.criteria;
  return {
    id: s.id, name: s.name, description: s.description, type: c.type ?? 'any',
    prefixes: (c.postcodePrefixes ?? []).join(', '), minOrders: c.minOrders?.toString() ?? '', maxOrders: c.maxOrders?.toString() ?? '',
    withinDays: c.orderedWithinDays?.toString() ?? '', neverOrdered: !!c.neverOrdered, consultationNoOrder: !!c.consultationNoOrder,
    tags: (c.tagsAny ?? []).join(', '),
  };
}
function buildCriteria(d: Draft): SegmentCriteria {
  const c: SegmentCriteria = {};
  if (d.type === 'private' || d.type === 'business') c.type = d.type;
  const pre = d.prefixes.split(/[\s,]+/).filter(Boolean);
  if (pre.length) c.postcodePrefixes = pre;
  if (d.minOrders !== '') c.minOrders = Number(d.minOrders);
  if (d.maxOrders !== '') c.maxOrders = Number(d.maxOrders);
  if (d.withinDays !== '') c.orderedWithinDays = Number(d.withinDays);
  if (d.neverOrdered) c.neverOrdered = true;
  if (d.consultationNoOrder) c.consultationNoOrder = true;
  const tags = d.tags.split(/[\s,]+/).filter(Boolean);
  if (tags.length) c.tagsAny = tags;
  return c;
}

export default function SegmentManager({ segments }: { segments: Segment[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((p) => (p ? { ...p, [k]: v } : p));

  async function save() {
    if (!draft) return;
    setBusy(true);
    const res = await saveSegment({ id: draft.id, name: draft.name.trim(), description: draft.description.trim(), criteria: buildCriteria(draft) });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparat.'); setDraft(null); router.refresh(); }
    else toast.error(res.error);
  }
  async function remove(id: string) {
    setBusy(true);
    const res = await deleteSegment(id);
    setBusy(false);
    setConfirm(null);
    if (res.ok) { toast.success('Borttaget.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!draft && <Button size="sm" onClick={() => setDraft(emptyDraft())}><Plus className="w-4 h-4" /> Nytt segment</Button>}
      </div>

      {draft && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-admin space-y-3">
          <h3 className="font-bold text-foreground">{draft.id ? 'Redigera segment' : 'Nytt segment'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block"><span className="text-xs text-muted-foreground">Namn</span><input className={field} value={draft.name} onChange={(e) => set('name', e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Beskrivning</span><input className={field} value={draft.description} onChange={(e) => set('description', e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Kundtyp</span>
              <select className={field} value={draft.type} onChange={(e) => set('type', e.target.value)}><option value="any">Alla</option><option value="private">Privat</option><option value="business">Företag</option></select>
            </label>
            <label className="block"><span className="text-xs text-muted-foreground">Postnummerprefix (komma)</span><input className={field} value={draft.prefixes} onChange={(e) => set('prefixes', e.target.value)} placeholder="40, 41, 42" /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Min antal ordrar</span><input type="number" className={field} value={draft.minOrders} onChange={(e) => set('minOrders', e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Max antal ordrar</span><input type="number" className={field} value={draft.maxOrders} onChange={(e) => set('maxOrders', e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Köpt inom (dagar)</span><input type="number" className={field} value={draft.withinDays} onChange={(e) => set('withinDays', e.target.value)} placeholder="365" /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Taggar (minst en, komma)</span><input className={field} value={draft.tags} onChange={(e) => set('tags', e.target.value)} placeholder="brf, vip" /></label>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-200"><input type="checkbox" checked={draft.neverOrdered} onChange={(e) => set('neverOrdered', e.target.checked)} className="accent-primary" /> Aldrig köpt</label>
            <label className="flex items-center gap-2 text-sm text-gray-200"><input type="checkbox" checked={draft.consultationNoOrder} onChange={(e) => set('consultationNoOrder', e.target.checked)} className="accent-primary" /> Rådgivning utan köp</label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Avbryt</Button>
            <Button size="sm" onClick={save} disabled={busy || !draft.name.trim()}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara segment'}</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {segments.map((s) => (
          <div key={s.id} className="rounded-2xl border border-border bg-card p-4 shadow-admin">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-medium text-foreground">{s.name}{s.isPreset && <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">förval</span>}</div>
                {s.description && <div className="text-xs text-muted-foreground">{s.description}</div>}
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => setDraft(toDraft(s))} className="text-muted-foreground hover:text-foreground"><Pencil className="w-4 h-4" /></button>
                {!s.isPreset && <button type="button" onClick={() => setConfirm(s.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
            <div className="mt-3 text-sm"><span className="text-foreground font-bold">{s.eligible}</span> <span className="text-muted-foreground">mottagare</span> <span className="text-muted-foreground/60">av {s.matched} matchande</span></div>
            <ConfirmDialog open={confirm === s.id} title={`Ta bort "${s.name}"?`} description="Segmentet tas bort. Kontakterna påverkas inte." confirmLabel="Ta bort" destructive pending={busy} onConfirm={() => remove(s.id)} onClose={() => setConfirm(null)} />
          </div>
        ))}
      </div>
    </div>
  );
}
