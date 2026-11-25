'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { formatKronor } from '@/lib/money';

export default function PriceSimulator({ thicknesses, extras }: { thicknesses: number[]; extras: { code: string; label: string }[] }) {
  const [w, setW] = useState(1000);
  const [h, setH] = useState(1000);
  const [t, setT] = useState(thicknesses[1] ?? 6);
  const [qty, setQty] = useState(1);
  const [selected, setSelected] = useState<string[]>(['lackering']);
  const [price, setPrice] = useState<{ priceInclMomsOre: number; priceExMomsOre: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const seq = useRef(0);
  useEffect(() => {
    const id = ++seq.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/price', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ widthMm: w, heightMm: h, thicknessMm: t, quantity: 1, addOns: selected }) });
        const json = await res.json();
        if (id === seq.current && res.ok) setPrice(json);
      } catch { /* ignore */ }
      finally { if (id === seq.current) setLoading(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [w, h, t, selected]);

  const input = 'w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm';

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <h2 className="font-bold text-white mb-4">Prissimulator</h2>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="text-xs text-muted-foreground">Bredd (mm)<input type="number" className={input} value={w} onChange={(e) => setW(Number(e.target.value))} /></label>
        <label className="text-xs text-muted-foreground">Höjd (mm)<input type="number" className={input} value={h} onChange={(e) => setH(Number(e.target.value))} /></label>
        <label className="text-xs text-muted-foreground">Tjocklek<select className={input} value={t} onChange={(e) => setT(Number(e.target.value))}>{thicknesses.map((v) => <option key={v} value={v}>{v} mm</option>)}</select></label>
        <label className="text-xs text-muted-foreground">Antal<input type="number" min={1} className={input} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} /></label>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {extras.map((e) => {
          const on = selected.includes(e.code);
          return (
            <button key={e.code} type="button" onClick={() => setSelected(on ? selected.filter((x) => x !== e.code) : [...selected, e.code])}
              className={`rounded-md border px-2 py-1 text-xs ${on ? 'border-primary bg-primary/10 text-white' : 'border-border text-muted-foreground'}`}>{e.label}</button>
          );
        })}
      </div>
      <div className="border-t border-border pt-3">
        {loading || !price ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Beräknar …</div>
        ) : (
          <div>
            <div className="text-2xl font-black text-white">{formatKronor(price.priceInclMomsOre * qty)} <span className="text-sm font-normal text-muted-foreground">inkl. moms</span></div>
            <div className="text-sm text-muted-foreground">{formatKronor(price.priceExMomsOre * qty)} exkl. moms{qty > 1 ? ` · ${formatKronor(price.priceInclMomsOre)}/st` : ''}</div>
          </div>
        )}
      </div>
    </div>
  );
}
