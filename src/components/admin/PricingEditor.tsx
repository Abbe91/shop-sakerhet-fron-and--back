'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { updatePriceSettings, updateThicknessPrice, updateExtraPrice, setExtraActive } from '@/lib/admin/pricingActions';
import type { PricingData } from '@/lib/admin/pricing';

export default function PricingEditor({ data }: { data: PricingData }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [tb, setTb] = useState(String(Math.round(data.settings.tb * 100)));
  const [vat, setVat] = useState(String(Math.round(data.settings.vatRate * 100)));
  const [round, setRound] = useState(String(Math.round(data.settings.roundToOre / 100)));
  const [thick, setThick] = useState<Record<number, string>>(Object.fromEntries(data.thicknesses.map((t) => [t.thicknessMm, String(Math.round(t.costPerM2Ore / 100))])));
  const [extra, setExtra] = useState<Record<string, string>>(Object.fromEntries(data.extras.map((e) => [e.code, String(Math.round(e.costOre / 100))])));

  async function run(key: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key); setErr(null); setSaved(null);
    const res = await fn();
    setBusy(null);
    if (res.ok) { setSaved(key); router.refresh(); setTimeout(() => setSaved(null), 2000); }
    else setErr(res.error ?? 'Fel.');
  }

  const input = 'w-24 rounded-md border border-input bg-background px-2 py-1 text-sm';
  const savedMark = (key: string) => (saved === key ? <Check className="w-4 h-4 text-primary" /> : null);

  return (
    <div className="space-y-8">
      {err && <p className="text-sm text-destructive">{err}</p>}

      {/* Settings */}
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold text-white mb-4">Marginal, moms &amp; avrundning</h2>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-sm text-muted-foreground">Marginal TB (%)<br /><input className={input} value={tb} onChange={(e) => setTb(e.target.value)} /></label>
          <label className="text-sm text-muted-foreground">Moms (%)<br /><input className={input} value={vat} onChange={(e) => setVat(e.target.value)} /></label>
          <label className="text-sm text-muted-foreground">Avrunda upp till (kr)<br /><input className={input} value={round} onChange={(e) => setRound(e.target.value)} /></label>
          <Button variant="outline" size="sm" disabled={busy !== null}
            onClick={() => run('settings', () => updatePriceSettings({ tb: Number(tb) / 100, vatRate: Number(vat) / 100, roundToOre: Math.round(Number(round) * 100) }))}>
            {busy === 'settings' ? <Loader2 className="w-4 h-4 animate-spin" /> : savedMark('settings')} Spara
          </Button>
        </div>
      </section>

      {/* Thicknesses */}
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold text-white mb-4">Stålpris per m² (kr, exkl. moms)</h2>
        <div className="space-y-2">
          {data.thicknesses.map((t) => (
            <div key={t.thicknessMm} className="flex items-center gap-3 text-sm">
              <span className="w-16 text-gray-300">{t.thicknessMm} mm</span>
              <input className={input} value={thick[t.thicknessMm] ?? ''} onChange={(e) => setThick({ ...thick, [t.thicknessMm]: e.target.value })} />
              {t.isDerived && <span className="text-[11px] text-amber-400">härlett – bekräfta</span>}
              <Button variant="outline" size="sm" disabled={busy !== null}
                onClick={() => run(`t${t.thicknessMm}`, () => updateThicknessPrice(t.thicknessMm, Math.round(Number(thick[t.thicknessMm]) * 100)))}>
                {busy === `t${t.thicknessMm}` ? <Loader2 className="w-4 h-4 animate-spin" /> : savedMark(`t${t.thicknessMm}`)} Spara
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Extras */}
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold text-white mb-4">Tillägg (kr, exkl. moms)</h2>
        <div className="space-y-2">
          {data.extras.map((e) => (
            <div key={e.code} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="w-40 text-gray-300">{e.label} <span className="text-muted-foreground text-xs">({e.code})</span></span>
              <input className={input} value={extra[e.code] ?? ''} onChange={(ev) => setExtra({ ...extra, [e.code]: ev.target.value })} />
              <Button variant="outline" size="sm" disabled={busy !== null}
                onClick={() => run(`e${e.code}`, () => updateExtraPrice(e.code, Math.round(Number(extra[e.code]) * 100)))}>
                {busy === `e${e.code}` ? <Loader2 className="w-4 h-4 animate-spin" /> : savedMark(`e${e.code}`)} Spara
              </Button>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input type="checkbox" checked={e.isActive} onChange={(ev) => run(`a${e.code}`, () => setExtraActive(e.code, ev.target.checked))} /> Aktiv
              </label>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">Ändringar loggas i prishistoriken och gäller direkt i kalkylen (/api/price).</p>
      </section>
    </div>
  );
}
