'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save, Send, Trash2, ChevronUp, ChevronDown, Plus, Monitor, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { renderCampaignHtml } from '@/lib/marketing/render';
import { newBlock, type Block, type BlockType, type RenderContext } from '@/lib/marketing/blocks';
import { updateCampaign, sendTest, sendNow, scheduleCampaign, deleteCampaign } from '@/lib/admin/campaignActions';
import { formatKronor } from '@/lib/money';
import type { CampaignDetail, RecipientStats } from '@/lib/admin/campaigns';
import type { PreviewBase } from '@/lib/marketing/send';

const field = 'w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const ADD_TYPES: { type: BlockType; label: string }[] = [
  { type: 'heading', label: 'Rubrik' }, { type: 'text', label: 'Text' }, { type: 'button', label: 'Knapp' },
  { type: 'hero', label: 'Bild' }, { type: 'models', label: 'Modeller' }, { type: 'discount', label: 'Rabattkod' }, { type: 'logo', label: 'Logotyp' },
];

export default function CampaignEditor({
  campaign, segments, discounts, previewBase, stats, attribution,
}: {
  campaign: CampaignDetail;
  segments: { id: string; name: string; eligible: number }[];
  discounts: { id: string; code: string }[];
  previewBase: PreviewBase;
  stats?: RecipientStats | null;
  attribution?: { orders: number; revenueOre: number } | null;
}) {
  const router = useRouter();
  const sent = campaign.status === 'sent';
  const [name, setName] = useState(campaign.name);
  const [subject, setSubject] = useState(campaign.subject);
  const [preview, setPreview] = useState(campaign.previewText);
  const [fromName, setFromName] = useState(campaign.fromName);
  const [allConsented, setAllConsented] = useState(campaign.allConsented);
  const [segmentIds, setSegmentIds] = useState<string[]>(campaign.segmentIds);
  const [discountId, setDiscountId] = useState<string>(campaign.discountCodeId ?? '');
  const [blocks, setBlocks] = useState<Block[]>(campaign.blocks);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [testTo, setTestTo] = useState('');
  const [schedule, setSchedule] = useState('');
  const [busy, setBusy] = useState<string>('');
  const [confirm, setConfirm] = useState<null | 'send' | 'delete'>(null);

  const updateBlock = (i: number, patch: Record<string, unknown>) => setBlocks((b) => b.map((bl, idx) => (idx === i ? ({ ...bl, ...patch } as Block) : bl)));
  const move = (i: number, dir: -1 | 1) => setBlocks((b) => { const n = [...b]; const j = i + dir; if (j < 0 || j >= n.length) return b; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const remove = (i: number) => setBlocks((b) => b.filter((_, idx) => idx !== i));
  const add = (t: BlockType) => setBlocks((b) => [...b, newBlock(t)]);

  const ctx: RenderContext = useMemo(() => {
    const disc = discounts.find((d) => d.id === discountId);
    const slug = (name || 'kampanj').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return {
      ...previewBase,
      unsubscribeUrl: `${previewBase.siteUrl}/avprenumerera/preview`,
      discount: disc ? { code: disc.code, description: 'Rabatt i kassan' } : null,
      utmQuery: `utm_source=email&utm_medium=campaign&utm_campaign=${encodeURIComponent(slug)}`,
      previewText: preview,
    };
  }, [previewBase, discounts, discountId, name, preview]);

  const html = useMemo(() => renderCampaignHtml(blocks, ctx), [blocks, ctx]);
  const recipientCount = allConsented ? '— (alla samtyckta)' : segmentIds.reduce((sum, id) => sum + (segments.find((s) => s.id === id)?.eligible ?? 0), 0);

  async function save() {
    setBusy('save');
    const res = await updateCampaign({ id: campaign.id, name, subject, previewText: preview, fromName, allConsented, segmentIds, discountCodeId: discountId || null, blocks });
    setBusy('');
    if (res.ok) { toast.success('Sparat.'); router.refresh(); } else toast.error(res.error);
  }
  async function runTest() {
    setBusy('test');
    const res = await sendTest(campaign.id, testTo);
    setBusy('');
    if (res.ok) toast.success(res.message ?? 'Skickat.'); else toast.error(res.error);
  }
  async function doSend() {
    setBusy('send');
    const res = await sendNow(campaign.id);
    setBusy(''); setConfirm(null);
    if (res.ok) { toast.success(res.message ?? 'Skickad.'); router.refresh(); } else toast.error(res.error);
  }
  async function doSchedule() {
    if (!schedule) return;
    setBusy('schedule');
    const res = await scheduleCampaign(campaign.id, schedule);
    setBusy('');
    if (res.ok) { toast.success(res.message ?? 'Schemalagd.'); router.refresh(); } else toast.error(res.error);
  }
  async function doDelete() {
    setBusy('delete');
    const res = await deleteCampaign(campaign.id);
    setBusy(''); setConfirm(null);
    if (res.ok) { toast.success('Borttagen.'); router.push('/admin/kampanjer'); } else toast.error(res.error);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
      {/* Left: settings + blocks */}
      <div className="space-y-5">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-admin space-y-3">
          <h2 className="font-bold text-foreground">Inställningar</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block"><span className="text-xs text-muted-foreground">Namn (internt)</span><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Avsändarnamn</span><input className={field} value={fromName} onChange={(e) => setFromName(e.target.value)} /></label>
            <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Ämnesrad</span><input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
            <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Förhandsvisningstext</span><input className={field} value={preview} onChange={(e) => setPreview(e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Rabattkod (valfri)</span>
              <select className={field} value={discountId} onChange={(e) => setDiscountId(e.target.value)}>
                <option value="">Ingen</option>
                {discounts.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
              </select>
            </label>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Mottagare</div>
            <label className="flex items-center gap-2 text-sm text-gray-200 mb-2"><input type="checkbox" checked={allConsented} onChange={(e) => setAllConsented(e.target.checked)} className="accent-primary" /> Alla samtyckta kontakter</label>
            {!allConsented && (
              <div className="flex flex-wrap gap-2">
                {segments.map((s) => {
                  const on = segmentIds.includes(s.id);
                  return <button key={s.id} type="button" onClick={() => setSegmentIds((ids) => on ? ids.filter((x) => x !== s.id) : [...ids, s.id])} className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-primary/40 bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>{s.name} · {s.eligible}</button>;
                })}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-admin">
          <h2 className="font-bold text-foreground mb-3">Innehåll</h2>
          <div className="space-y-2">
            {blocks.map((b, i) => (
              <div key={i} className="rounded-lg border border-border bg-background/50 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{b.type}</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(i, -1)} className="text-muted-foreground hover:text-foreground"><ChevronUp className="w-4 h-4" /></button>
                    <button type="button" onClick={() => move(i, 1)} className="text-muted-foreground hover:text-foreground"><ChevronDown className="w-4 h-4" /></button>
                    <button type="button" onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                {b.type === 'heading' && <input className={field} value={b.text} onChange={(e) => updateBlock(i, { text: e.target.value })} />}
                {b.type === 'text' && <textarea rows={3} className={field} value={b.text} onChange={(e) => updateBlock(i, { text: e.target.value })} />}
                {b.type === 'button' && <div className="grid grid-cols-2 gap-2"><input className={field} placeholder="Etikett" value={b.label} onChange={(e) => updateBlock(i, { label: e.target.value })} /><input className={field} placeholder="URL ({{site}}/...)" value={b.url} onChange={(e) => updateBlock(i, { url: e.target.value })} /></div>}
                {b.type === 'hero' && <input className={field} placeholder="Bild-URL (från Media)" value={b.imageUrl} onChange={(e) => updateBlock(i, { imageUrl: e.target.value })} />}
                {b.type === 'models' && <input className={field} placeholder="Modellkoder, t.ex. A, B, C" value={b.codes.join(', ')} onChange={(e) => updateBlock(i, { codes: e.target.value.split(/[\s,]+/).map((x) => x.trim().toUpperCase()).filter(Boolean) })} />}
                {b.type === 'discount' && <p className="text-xs text-muted-foreground">Visar den valda rabattkoden.</p>}
                {b.type === 'logo' && <p className="text-xs text-muted-foreground">Säkerhetab-logotyp.</p>}
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ADD_TYPES.map((t) => <button key={t.type} type="button" onClick={() => add(t.type)} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"><Plus className="w-3 h-3" /> {t.label}</button>)}
          </div>
        </div>
      </div>

      {/* Right: preview + send */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button onClick={save} disabled={busy !== '' || sent} size="sm">{busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Spara</Button>
          <div className="flex gap-1">
            <button type="button" onClick={() => setDevice('desktop')} className={`p-1.5 rounded ${device === 'desktop' ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}><Monitor className="w-4 h-4" /></button>
            <button type="button" onClick={() => setDevice('mobile')} className={`p-1.5 rounded ${device === 'mobile' ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}><Smartphone className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-3 shadow-admin overflow-hidden">
          <iframe title="Förhandsvisning" srcDoc={html} className="w-full rounded-lg bg-white" style={{ height: 520, maxWidth: device === 'mobile' ? 360 : '100%', margin: '0 auto', display: 'block' }} />
        </div>

        {stats && (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-admin">
            <h3 className="font-bold text-foreground mb-3">Statistik</h3>
            <div className="grid grid-cols-3 gap-y-3 text-center">
              {([['Skickade', stats.sent + stats.delivered + stats.opened + stats.clicked], ['Levererade', stats.delivered + stats.opened + stats.clicked], ['Öppnade', stats.opened + stats.clicked], ['Klickade', stats.clicked], ['Avreg.', stats.unsubscribed], ['Studsade', stats.bounced]] as const).map(([label, n]) => (
                <div key={label}><div className="text-lg font-black text-foreground">{n}</div><div className="text-[11px] text-muted-foreground">{label}</div></div>
              ))}
            </div>
            {attribution && (
              <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Tillskrivna köp</span>
                <span className="text-foreground font-semibold">{attribution.orders} st · {formatKronor(attribution.revenueOre)}</span>
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-4 shadow-admin space-y-3">
          <div className="text-sm text-muted-foreground">Mottagare: <span className="text-foreground font-semibold">{recipientCount}</span></div>
          <div className="flex gap-2">
            <input className={field} placeholder="din@epost.se" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
            <Button variant="outline" size="sm" onClick={runTest} disabled={busy !== '' || !testTo.trim()}>{busy === 'test' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Testa</Button>
          </div>
          <div className="flex gap-2">
            <input type="datetime-local" className={field} value={schedule} onChange={(e) => setSchedule(e.target.value)} />
            <Button variant="outline" size="sm" onClick={doSchedule} disabled={busy !== '' || !schedule || sent}>Schemalägg</Button>
          </div>
          <Button className="w-full" onClick={() => setConfirm('send')} disabled={busy !== '' || sent}>Skicka nu</Button>
          {sent && <p className="text-xs text-emerald-400 text-center">Kampanjen är skickad.</p>}
          <button type="button" onClick={() => setConfirm('delete')} className="w-full text-xs text-muted-foreground hover:text-destructive">Ta bort kampanj</button>
        </div>
      </div>

      <ConfirmDialog open={confirm === 'send'} title="Skicka kampanjen nu?" description={`Kampanjen skickas till alla matchande, samtyckta mottagare. Detta går inte att ångra.`} confirmLabel="Skicka" pending={busy === 'send'} onConfirm={doSend} onClose={() => setConfirm(null)} />
      <ConfirmDialog open={confirm === 'delete'} title="Ta bort kampanjen?" description="Kampanjen och dess utskickshistorik tas bort permanent." confirmLabel="Ta bort" destructive pending={busy === 'delete'} onConfirm={doDelete} onClose={() => setConfirm(null)} />
    </div>
  );
}
