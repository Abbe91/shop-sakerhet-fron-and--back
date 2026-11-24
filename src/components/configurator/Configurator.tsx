'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GrillePreview from '@/components/configurator/GrillePreview';
import { useCart } from '@/components/cart/CartProvider';
import { formatKronor } from '@/lib/money';
import type { AddOnId } from '@/lib/pricing/types';
import type { PreviewPattern } from '@/lib/configurator/preview';
import type { ConfiguratorData } from '@/lib/models/types';
import type { HingeSide, LockType } from '@/lib/cart/types';

type Surface = 'standard' | 'annan' | 'galv';
type PriceMode = 'private' | 'business';

const HINGE_SIDES: { value: HingeSide; label: string }[] = [
  { value: 'left', label: 'Vänster' },
  { value: 'right', label: 'Höger' },
  { value: 'top', label: 'Överkant' },
  { value: 'bottom', label: 'Underkant' },
];

function surfaceAddOns(s: Surface): AddOnId[] {
  if (s === 'annan') return ['lackering', 'extraLack'];
  if (s === 'galv') return ['lackering', 'galvning'];
  return ['lackering'];
}

interface Price {
  priceInclMomsOre: number;
  priceExMomsOre: number;
  deltas: { extraLack: number; galvning: number };
}

export default function Configurator({
  data,
  initialModel,
}: {
  data: ConfiguratorData;
  initialModel?: string;
}) {
  const router = useRouter();
  const { add } = useCart();

  const models = data.models;
  const firstModel = models.find((m) => m.code === initialModel) ?? models[0];

  // Which priced extras exist/are active drives which options are shown — all editable
  // in the dashboard (the `extras` table). Prices flow through /api/price.
  const activeExtras = useMemo(() => new Set(data.extras.map((e) => e.code)), [data.extras]);
  const extraLabel = (code: string, fallback: string) =>
    data.extras.find((e) => e.code === code)?.label ?? fallback;

  const surfaces = useMemo(() => {
    const list: { value: Surface; label: string }[] = [{ value: 'standard', label: 'Standardfärg (RAL 9005/9016)' }];
    if (activeExtras.has('extraLack')) list.push({ value: 'annan', label: extraLabel('extraLack', 'Annan RAL-färg') });
    if (activeExtras.has('galvning')) list.push({ value: 'galv', label: extraLabel('galvning', 'Varmförzinkning + pulverlack') });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExtras, data.extras]);

  const lockOptions = useMemo(() => {
    const list: { value: LockType; label: string }[] = [];
    if (activeExtras.has('las')) list.push({ value: 'cylinder', label: extraLabel('las', 'Cylinderlås') });
    if (activeExtras.has('bygelHang')) list.push({ value: 'padlock', label: extraLabel('bygelHang', 'Hänglås') });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExtras, data.extras]);

  const [modelCode, setModelCode] = useState(firstModel?.code ?? 'A');
  const model = models.find((m) => m.code === modelCode) ?? firstModel;

  const [widthMm, setWidthMm] = useState(model ? Math.round((model.minWidthMm + model.maxWidthMm) / 2 / 100) * 100 : 1000);
  const [heightMm, setHeightMm] = useState(model ? Math.round((model.minHeightMm + model.maxHeightMm) / 2 / 100) * 100 : 1000);
  const [thicknessMm, setThicknessMm] = useState(data.thicknesses[1]?.thicknessMm ?? 6);
  const [surface, setSurface] = useState<Surface>('standard');
  const [openable, setOpenable] = useState(false);
  const [hingeSide, setHingeSide] = useState<HingeSide | null>(null);
  const [lockType, setLockType] = useState<LockType | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [priceMode, setPriceMode] = useState<PriceMode>('private');

  const [price, setPrice] = useState<Price | null>(null);
  const [pricing, setPricing] = useState(false);
  const [priceError, setPriceError] = useState(false);
  const [added, setAdded] = useState(false);

  const addOns = useMemo<AddOnId[]>(() => {
    const list: AddOnId[] = [...surfaceAddOns(surface)];
    if (openable && activeExtras.has('gangjarn')) list.push('gangjarn');
    if (openable && lockType === 'cylinder') list.push('las');
    if (openable && lockType === 'padlock') list.push('bygelHang');
    return list;
  }, [surface, openable, lockType, activeExtras]);

  const errors = useMemo(() => {
    const e: string[] = [];
    if (!model) return ['Ingen modell vald.'];
    if (widthMm < model.minWidthMm || widthMm > model.maxWidthMm)
      e.push(`Bredd måste vara ${model.minWidthMm}–${model.maxWidthMm} mm.`);
    if (heightMm < model.minHeightMm || heightMm > model.maxHeightMm)
      e.push(`Höjd måste vara ${model.minHeightMm}–${model.maxHeightMm} mm.`);
    if (openable && !hingeSide) e.push('Välj gångjärnssida för öppningsbart galler.');
    if (quantity < 1) e.push('Antal måste vara minst 1.');
    return e;
  }, [model, widthMm, heightMm, openable, hingeSide, quantity]);

  const valid = errors.length === 0;

  const seq = useRef(0);
  useEffect(() => {
    if (!valid) {
      setPrice(null);
      return;
    }
    const id = ++seq.current;
    setPricing(true);
    setPriceError(false);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ widthMm, heightMm, thicknessMm, quantity: 1, addOns }),
        });
        if (!res.ok) throw new Error('price');
        const json = (await res.json()) as Price;
        if (id === seq.current) setPrice(json);
      } catch {
        if (id === seq.current) setPriceError(true);
      } finally {
        if (id === seq.current) setPricing(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [valid, widthMm, heightMm, thicknessMm, addOns]);

  if (!model) {
    return <p className="text-muted-foreground">Inga konfigurerbara modeller tillgängliga.</p>;
  }

  const unitIncl = price?.priceInclMomsOre ?? 0;
  const unitEx = price?.priceExMomsOre ?? 0;
  const totalIncl = unitIncl * quantity;
  const totalEx = unitEx * quantity;

  function surfaceDeltaLabel(value: Surface): string {
    if (value === 'standard') return 'Ingår';
    if (!price) return '';
    const d = value === 'annan' ? price.deltas.extraLack : price.deltas.galvning;
    return `+${formatKronor(d)}/st`;
  }

  function onAdd() {
    if (!valid || !price) return;
    add({
      modelCode: model!.code,
      modelName: model!.name,
      widthMm,
      heightMm,
      thicknessMm,
      openable,
      hingeSide: openable ? hingeSide : null,
      lockType: openable ? lockType : null,
      addOns,
      quantity,
      unitInclMomsOre: price.priceInclMomsOre,
      unitExMomsOre: price.priceExMomsOre,
      vatRate: data.vatRate,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  const fieldClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
  const chip = (active: boolean) =>
    `rounded-md border px-3 py-1.5 text-sm transition-colors ${active ? 'border-primary bg-primary/10 text-white' : 'border-border hover:border-white/30 text-gray-300'}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8">
      <div className="space-y-8">
        {/* Model */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Modell</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {models.map((m) => (
              <button
                key={m.code}
                type="button"
                onClick={() => setModelCode(m.code)}
                className={`rounded-md border px-3 py-2 text-sm text-left transition-colors ${
                  m.code === modelCode ? 'border-primary bg-primary/10 text-white' : 'border-border hover:border-white/30 text-gray-300'
                }`}
              >
                <span className="font-bold">{m.code}</span>
                <span className="block text-xs text-muted-foreground truncate">{m.name.replace(/^Modell \w+ – /, '')}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Dimensions */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Mått</h2>
            <a href="/sa-fungerar-det#sa-mater-du" className="text-xs text-primary hover:underline">Så mäter du</a>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-muted-foreground">Bredd (mm)</span>
              <input type="number" className={fieldClass} value={widthMm} min={model.minWidthMm} max={model.maxWidthMm} onChange={(e) => setWidthMm(Number(e.target.value))} />
              <span className="text-[11px] text-muted-foreground">{model.minWidthMm}–{model.maxWidthMm} mm</span>
            </label>
            <label className="block">
              <span className="text-xs text-muted-foreground">Höjd (mm)</span>
              <input type="number" className={fieldClass} value={heightMm} min={model.minHeightMm} max={model.maxHeightMm} onChange={(e) => setHeightMm(Number(e.target.value))} />
              <span className="text-[11px] text-muted-foreground">{model.minHeightMm}–{model.maxHeightMm} mm</span>
            </label>
          </div>
        </section>

        {/* Thickness */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Godstjocklek</h2>
          <div className="flex flex-wrap gap-2">
            {data.thicknesses.map((t) => (
              <button key={t.thicknessMm} type="button" onClick={() => setThicknessMm(t.thicknessMm)} className={chip(t.thicknessMm === thicknessMm)}>
                {t.thicknessMm} mm
              </button>
            ))}
          </div>
        </section>

        {/* Surface */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Yta &amp; färg</h2>
          <div className="space-y-2">
            {surfaces.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setSurface(s.value)}
                className={`w-full flex items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors ${
                  s.value === surface ? 'border-primary bg-primary/10 text-white' : 'border-border hover:border-white/30 text-gray-300'
                }`}
              >
                <span>{s.label}</span>
                <span className="text-xs text-muted-foreground">{surfaceDeltaLabel(s.value)}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Openable */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Öppningsbart</h2>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={openable} onChange={(e) => { setOpenable(e.target.checked); if (!e.target.checked) { setHingeSide(null); setLockType(null); } }} />
            Öppningsbart galler (gångjärn)
          </label>
          {openable && (
            <div className="mt-4 space-y-4 pl-1">
              <div>
                <span className="text-xs text-muted-foreground block mb-2">Gångjärnssida</span>
                <div className="flex flex-wrap gap-2">
                  {HINGE_SIDES.map((h) => (
                    <button key={h.value} type="button" onClick={() => setHingeSide(h.value)} className={chip(h.value === hingeSide)}>{h.label}</button>
                  ))}
                </div>
              </div>
              {lockOptions.length > 0 && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-2">Lås</span>
                  <div className="flex flex-wrap gap-2">
                    {lockOptions.map((l) => (
                      <button key={l.value} type="button" onClick={() => setLockType(lockType === l.value ? null : l.value)} className={chip(l.value === lockType)}>{l.label}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Quantity */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Antal</h2>
          <input type="number" min={1} className={`${fieldClass} max-w-[120px]`} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))} />
        </section>

        <p className="text-xs text-muted-foreground">
          Montering/installation erbjuds endast i Göteborgsområdet och väljs i kassan utifrån din leveransadress.
        </p>
      </div>

      {/* Right: preview + price */}
      <div className="lg:sticky lg:top-24 h-fit space-y-4">
        <GrillePreview pattern={modelCode as PreviewPattern} widthMm={widthMm} heightMm={heightMm} />

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="inline-flex rounded-md border border-border p-0.5 mb-4">
            {([['private', 'Privat'], ['business', 'Företag']] as const).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setPriceMode(v)} className={`px-3 py-1 text-xs font-medium rounded ${priceMode === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{label}</button>
            ))}
          </div>

          {errors.length > 0 ? (
            <ul className="text-sm text-destructive space-y-1">{errors.map((e) => (<li key={e}>• {e}</li>))}</ul>
          ) : priceError ? (
            <p className="text-sm text-destructive">Kunde inte hämta pris. Försök igen.</p>
          ) : pricing || !price ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Beräknar pris …</div>
          ) : (
            <div>
              <div className="text-3xl font-black text-white">
                {formatKronor(priceMode === 'private' ? totalIncl : totalEx)}
                <span className="text-sm font-normal text-muted-foreground ml-2">{priceMode === 'private' ? 'inkl. moms' : 'exkl. moms'}</span>
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {formatKronor(priceMode === 'private' ? totalEx : totalIncl)} {priceMode === 'private' ? 'exkl. moms' : 'inkl. moms'}
                {quantity > 1 && <span className="ml-1">· {formatKronor(priceMode === 'private' ? unitIncl : unitEx)}/st</span>}
              </div>
              <p className="text-[11px] text-muted-foreground mt-2">Priset avser gallret. Frakt tillkommer och beräknas i kassan.</p>
            </div>
          )}

          <Button className="w-full mt-5" size="lg" disabled={!valid || !price || pricing} onClick={onAdd}>
            {added ? (<><Check className="w-4 h-4" /> Tillagd i varukorgen</>) : (<>Lägg i varukorg <ArrowRight className="w-4 h-4" /></>)}
          </Button>
          {added && (
            <Button variant="outline" className="w-full mt-2" onClick={() => router.push('/varukorg')}>Till varukorgen</Button>
          )}
        </div>
      </div>
    </div>
  );
}
