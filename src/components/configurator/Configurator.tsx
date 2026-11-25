'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, ArrowRight, ArrowLeft, ChevronDown, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GrillePreview from '@/components/configurator/GrillePreview';
import { useCart } from '@/components/cart/CartProvider';
import { formatKronor } from '@/lib/money';
import { writeConsultHandoff } from '@/lib/consultations/handoff';
import { resolveAddOns, validateSelection, type ConfiguratorSelection, type Edge } from '@/lib/configurator/rules';
import type { PreviewPattern } from '@/lib/configurator/preview';
import type { ConfiguratorData } from '@/lib/models/types';
import type { HingeSide, LockType } from '@/lib/cart/types';

type PriceMode = 'private' | 'business';
interface Price { priceInclMomsOre: number; priceExMomsOre: number }

const STEPS = ['Mall', 'Mått', 'Tjocklek', 'Funktion', 'Montering', 'Placering', 'Ytbehandling', 'Antal'];
const EDGES: Edge[] = ['top', 'right', 'bottom', 'left'];
const EDGE_LABEL: Record<Edge, string> = { top: 'Övre', right: 'Höger', bottom: 'Nedre', left: 'Vänster' };

export default function Configurator({ data, initialModel }: { data: ConfiguratorData; initialModel?: string }) {
  const router = useRouter();
  const { add } = useCart();
  const { catalog, models } = data;

  const firstModel = models.find((m) => m.code === initialModel) ?? models[0];

  const [sel, setSel] = useState<ConfiguratorSelection>(() => ({
    modelCode: firstModel?.code ?? 'A',
    widthMm: firstModel ? Math.round((firstModel.minWidthMm + firstModel.maxWidthMm) / 2 / 100) * 100 : 1000,
    heightMm: firstModel ? Math.round((firstModel.minHeightMm + firstModel.maxHeightMm) / 2 / 100) * 100 : 1000,
    thicknessMm: 8,
    func: 'fixed',
    hingeSide: null,
    openingDirection: null,
    lock: 'none',
    mounting: 'wall',
    vinkeljarn: [],
    placement: 'outdoor',
    wallMaterial: 'concrete',
    screwHoleMm: 11,
    surface: 'svart',
    ralCode: null,
    extraRustProtection: false,
    quantity: 1,
  }));

  const [step, setStep] = useState(0);
  const [priceMode, setPriceMode] = useState<PriceMode>('private');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [price, setPrice] = useState<Price | null>(null);
  const [pricing, setPricing] = useState(false);
  const [added, setAdded] = useState(false);

  const model = models.find((m) => m.code === sel.modelCode) ?? firstModel!;
  const patch = (p: Partial<ConfiguratorSelection>) => setSel((s) => ({ ...s, ...p }));

  const addOns = useMemo(() => resolveAddOns(sel, catalog), [sel, catalog]);
  const errors = useMemo(() => validateSelection(sel, model, catalog), [sel, model, catalog]);
  const valid = errors.length === 0;

  // Live server price (unit, quantity 1), debounced.
  const seq = useRef(0);
  useEffect(() => {
    if (sel.widthMm < model.minWidthMm || sel.widthMm > model.maxWidthMm || sel.heightMm < model.minHeightMm || sel.heightMm > model.maxHeightMm) {
      setPrice(null);
      return;
    }
    const id = ++seq.current;
    setPricing(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch('/api/price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ widthMm: sel.widthMm, heightMm: sel.heightMm, thicknessMm: sel.thicknessMm, quantity: 1, addOns }),
        });
        const json = (await res.json()) as Price;
        if (id === seq.current && res.ok) setPrice(json);
      } catch {
        /* keep previous */
      } finally {
        if (id === seq.current) setPricing(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [sel.widthMm, sel.heightMm, sel.thicknessMm, addOns, model]);

  if (!model) return <p className="text-muted-foreground">Inga konfigurerbara modeller tillgängliga.</p>;

  const unitIncl = (price?.priceInclMomsOre ?? 0) * sel.quantity;
  const unitEx = (price?.priceExMomsOre ?? 0) * sel.quantity;

  function onAdd() {
    if (!valid || !price) return;
    const surfaceDef = catalog.surfaces.find((s) => s.id === sel.surface);
    add({
      modelCode: model.code,
      modelName: model.name,
      widthMm: sel.widthMm,
      heightMm: sel.heightMm,
      thicknessMm: sel.thicknessMm,
      openable: sel.func === 'hinged',
      hingeSide: sel.func === 'hinged' ? (sel.hingeSide as HingeSide | null) : null,
      openingDirection: sel.func === 'hinged' ? sel.openingDirection : null,
      lockType: sel.func === 'hinged' && sel.lock !== 'none' ? (sel.lock as LockType) : null,
      mounting: sel.mounting,
      vinkeljarn: sel.mounting === 'angled' ? sel.vinkeljarn : [],
      placement: sel.placement,
      wallMaterial: sel.wallMaterial,
      screwHoleMm: sel.screwHoleMm,
      surface: sel.surface,
      ralCode: sel.surface === 'valfri' ? sel.ralCode : (surfaceDef?.ralCode ?? null),
      extraRustProtection: sel.extraRustProtection && sel.surface !== 'galvaniserat',
      addOns,
      quantity: sel.quantity,
      unitInclMomsOre: price.priceInclMomsOre,
      unitExMomsOre: price.priceExMomsOre,
      vatRate: data.vatRate,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  }

  function onConsult() {
    const surfaceDef = catalog.surfaces.find((s) => s.id === sel.surface);
    writeConsultHandoff({
      modelCode: model.code,
      modelName: model.name,
      widthMm: sel.widthMm,
      heightMm: sel.heightMm,
      thicknessMm: sel.thicknessMm,
      quantity: sel.quantity,
      openable: sel.func === 'hinged',
      hingeSide: sel.func === 'hinged' ? sel.hingeSide : null,
      openingDirection: sel.func === 'hinged' ? sel.openingDirection : null,
      lockType: sel.func === 'hinged' && sel.lock !== 'none' ? (sel.lock as 'cylinder' | 'padlock') : null,
      mounting: sel.mounting,
      vinkeljarn: sel.mounting === 'angled' ? sel.vinkeljarn : [],
      placement: sel.placement,
      wallMaterial: sel.wallMaterial,
      screwHoleMm: sel.screwHoleMm,
      surface: sel.surface,
      ralCode: sel.surface === 'valfri' ? sel.ralCode : (surfaceDef?.ralCode ?? null),
      extraRustProtection: sel.extraRustProtection && sel.surface !== 'galvaniserat',
      addOns,
      unitInclMomsOre: price?.priceInclMomsOre ?? 0,
      unitExMomsOre: price?.priceExMomsOre ?? 0,
    });
    router.push('/radgivning');
  }

  const chip = (active: boolean) =>
    `rounded-md border px-3 py-2 text-sm transition-colors ${active ? 'border-primary bg-primary/10 text-white' : 'border-border hover:border-white/30 text-gray-300'}`;
  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
      {/* Steps */}
      <div>
        {/* Stepper */}
        <ol className="flex flex-wrap gap-1.5 mb-6 text-xs">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => setStep(i)}
                className={`px-2.5 py-1 rounded-full border transition-colors ${i === step ? 'border-primary bg-primary/10 text-white' : i < step ? 'border-border text-gray-300' : 'border-border text-muted-foreground'}`}
              >
                {i + 1}. {label}
              </button>
            </li>
          ))}
        </ol>

        <div className="min-h-[280px]">
          {step === 0 && (
            <section>
              <h2 className="font-bold text-white mb-1">Välj mall</h2>
              <p className="text-sm text-muted-foreground mb-4">Snabbstart – välj ett mönster, justera sedan fritt.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {catalog.presets.filter((p) => models.some((m) => m.code === p.modelCode)).map((p) => (
                  <button key={p.id} type="button" onClick={() => patch({ modelCode: p.modelCode })}
                    className={`text-left rounded-lg border p-4 transition-colors ${sel.modelCode === p.modelCode ? 'border-primary bg-primary/10' : 'border-border hover:border-white/30'}`}>
                    <div className="font-bold text-white text-sm">{p.labelSv}</div>
                    <div className="text-xs text-muted-foreground mt-1">{p.descriptionSv}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 1 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-white">Mått</h2>
                <a href="/sa-fungerar-det#sa-mater-du" className="text-xs text-primary hover:underline">Så mäter du</a>
              </div>
              <div className="grid grid-cols-2 gap-4 max-w-md">
                <label className="block"><span className="text-xs text-muted-foreground">Bredd (mm)</span>
                  <input type="number" className={field} value={sel.widthMm} min={model.minWidthMm} max={model.maxWidthMm} onChange={(e) => patch({ widthMm: Number(e.target.value) })} />
                  <span className="text-[11px] text-muted-foreground">{model.minWidthMm}–{model.maxWidthMm} mm</span></label>
                <label className="block"><span className="text-xs text-muted-foreground">Höjd (mm)</span>
                  <input type="number" className={field} value={sel.heightMm} min={model.minHeightMm} max={model.maxHeightMm} onChange={(e) => patch({ heightMm: Number(e.target.value) })} />
                  <span className="text-[11px] text-muted-foreground">{model.minHeightMm}–{model.maxHeightMm} mm</span></label>
              </div>
            </section>
          )}

          {step === 2 && (
            <section>
              <h2 className="font-bold text-white mb-4">Godstjocklek</h2>
              <div className="flex flex-wrap gap-2">
                {catalog.thicknesses.map((t) => (
                  <button key={t.value} type="button" onClick={() => patch({ thicknessMm: t.value })} className={chip(t.value === sel.thicknessMm)}>
                    <span className="font-bold">{t.labelSv}</span><span className="block text-[11px] text-muted-foreground">{t.descSv}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-5">
              <div>
                <h2 className="font-bold text-white mb-3">Funktion</h2>
                <div className="flex gap-2">
                  {catalog.functions.map((f) => (
                    <button key={f.id} type="button" onClick={() => patch({ func: f.id, ...(f.id === 'fixed' ? { hingeSide: null, openingDirection: null, lock: 'none' } : {}) })} className={chip(sel.func === f.id)}>{f.labelSv}</button>
                  ))}
                </div>
              </div>
              {sel.func === 'hinged' && (
                <>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-2">Gångjärnssida</span>
                    <div className="flex flex-wrap gap-2">
                      {catalog.hingeSides.map((h) => (
                        <button key={h.id} type="button" onClick={() => patch({ hingeSide: h.id })} className={chip(sel.hingeSide === h.id)}>{h.labelSv}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-2">Öppningsriktning</span>
                    <div className="flex gap-2">
                      {catalog.openingDirections.map((d) => (
                        <button key={d.id} type="button" onClick={() => patch({ openingDirection: d.id })} className={chip(sel.openingDirection === d.id)}>{d.labelSv}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-2">Lås</span>
                    <div className="flex flex-wrap gap-2">
                      {catalog.locks.map((l) => (
                        <button key={l.id} type="button" onClick={() => patch({ lock: l.id })} className={chip(sel.lock === l.id)}>{l.labelSv}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {step === 4 && (
            <section className="space-y-5">
              <div>
                <h2 className="font-bold text-white mb-3">Monteringsmetod</h2>
                <div className="flex flex-wrap gap-2">
                  {catalog.mountings.map((m) => (
                    <button key={m.id} type="button" onClick={() => patch({ mounting: m.id, ...(m.id !== 'angled' ? { vinkeljarn: [] } : {}) })} className={chip(sel.mounting === m.id)}>
                      {m.labelSv}{m.id === 'angled' ? ' (+525 kr/galler)' : ''}
                    </button>
                  ))}
                </div>
              </div>
              {sel.mounting === 'angled' && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-2">Vinkeljärn (välj sidor)</span>
                  <div className="flex flex-wrap gap-2">
                    {EDGES.map((e) => {
                      const on = sel.vinkeljarn.includes(e);
                      return (
                        <button key={e} type="button" onClick={() => patch({ vinkeljarn: on ? sel.vinkeljarn.filter((x) => x !== e) : [...sel.vinkeljarn, e] })} className={chip(on)}>{EDGE_LABEL[e]}</button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {step === 5 && (
            <section className="space-y-5">
              <div>
                <h2 className="font-bold text-white mb-3">Placering</h2>
                <div className="flex gap-2">
                  {catalog.placements.map((p) => (
                    <button key={p.id} type="button" onClick={() => patch({ placement: p.id })} className={chip(sel.placement === p.id)}>{p.labelSv}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block mb-2">Väggmaterial</span>
                <div className="flex flex-wrap gap-2">
                  {catalog.wallMaterials.map((w) => (
                    <button key={w.id} type="button" onClick={() => patch({ wallMaterial: w.id })} className={chip(sel.wallMaterial === w.id)}>{w.labelSv}</button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">{catalog.wallMaterials.find((w) => w.id === sel.wallMaterial)?.tipSv}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block mb-2">Skruvhål (Ø mm)</span>
                <div className="flex flex-wrap gap-2">
                  {catalog.screwHoleDiametersMm.map((d) => (
                    <button key={d} type="button" onClick={() => patch({ screwHoleMm: d })} className={chip(sel.screwHoleMm === d)}>Ø{d}</button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {step === 6 && (
            <section className="space-y-5">
              <div>
                <h2 className="font-bold text-white mb-3">Ytbehandling</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {catalog.surfaces.map((s) => (
                    <button key={s.id} type="button" onClick={() => patch({ surface: s.id, ...(s.id !== 'valfri' ? { ralCode: null } : {}) })} className={chip(sel.surface === s.id)}>{s.labelSv}</button>
                  ))}
                </div>
              </div>
              {sel.surface === 'valfri' && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-2">Välj RAL-färg</span>
                  <div className="flex flex-wrap gap-2">
                    {catalog.ralColors.map((r) => (
                      <button key={r.code} type="button" onClick={() => patch({ ralCode: r.code })} title={r.labelSv}
                        className={`w-9 h-9 rounded-md border-2 ${sel.ralCode === r.code ? 'border-primary' : 'border-border'}`} style={{ backgroundColor: r.hex }} />
                    ))}
                  </div>
                </div>
              )}
              {sel.surface !== 'galvaniserat' && (
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input type="checkbox" checked={sel.extraRustProtection} onChange={(e) => patch({ extraRustProtection: e.target.checked })} />
                  {catalog.extraRustProtection.labelSv}
                </label>
              )}
            </section>
          )}

          {step === 7 && (
            <section>
              <h2 className="font-bold text-white mb-3">Antal</h2>
              <input type="number" min={1} className={`${field} max-w-[120px]`} value={sel.quantity} onChange={(e) => patch({ quantity: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} />
            </section>
          )}
        </div>

        {/* Nav */}
        <div className="flex justify-between mt-8">
          <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft className="w-4 h-4" /> Tillbaka
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>Nästa <ArrowRight className="w-4 h-4" /></Button>
          ) : (
            <Button onClick={onAdd} disabled={!valid || !price || pricing}>
              {added ? (<><Check className="w-4 h-4" /> Tillagd</>) : (<>Lägg i varukorg <ArrowRight className="w-4 h-4" /></>)}
            </Button>
          )}
        </div>
      </div>

      {/* Sidebar: preview + price + summary */}
      <aside className="lg:sticky lg:top-24 h-fit space-y-4">
        <GrillePreview pattern={model.code as PreviewPattern} widthMm={sel.widthMm} heightMm={sel.heightMm} />

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="inline-flex rounded-md border border-border p-0.5 mb-4">
            {([['private', 'Privat'], ['business', 'Företag']] as const).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setPriceMode(v)} className={`px-3 py-1 text-xs font-medium rounded ${priceMode === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{label}</button>
            ))}
          </div>
          {errors.length > 0 ? (
            <ul className="text-sm text-destructive space-y-1">{errors.map((e) => <li key={e}>• {e}</li>)}</ul>
          ) : pricing || !price ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="w-4 h-4 animate-spin" /> Beräknar pris …</div>
          ) : (
            <div>
              <div className="text-3xl font-black text-white">{formatKronor(priceMode === 'private' ? unitIncl : unitEx)}
                <span className="text-sm font-normal text-muted-foreground ml-2">{priceMode === 'private' ? 'inkl. moms' : 'exkl. moms'}</span></div>
              <div className="text-sm text-muted-foreground mt-1">{formatKronor(priceMode === 'private' ? unitEx : unitIncl)} {priceMode === 'private' ? 'exkl. moms' : 'inkl. moms'}</div>
              <p className="text-[11px] text-muted-foreground mt-2">Priset avser gallret. Frakt tillkommer i kassan.</p>
            </div>
          )}

          {/* Collapsible summary */}
          <button type="button" onClick={() => setSummaryOpen((o) => !o)} className="flex items-center justify-between w-full mt-4 pt-4 border-t border-border text-sm text-gray-300">
            <span>Sammanfattning</span><ChevronDown className={`w-4 h-4 transition-transform ${summaryOpen ? 'rotate-180' : ''}`} />
          </button>
          {summaryOpen && (
            <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
              <div className="flex justify-between"><dt>Modell</dt><dd className="text-gray-300">{model.name.replace(/^Modell \w+ – /, '')}</dd></div>
              <div className="flex justify-between"><dt>Mått</dt><dd className="text-gray-300">{sel.widthMm}×{sel.heightMm} mm</dd></div>
              <div className="flex justify-between"><dt>Tjocklek</dt><dd className="text-gray-300">{sel.thicknessMm} mm</dd></div>
              <div className="flex justify-between"><dt>Funktion</dt><dd className="text-gray-300">{sel.func === 'hinged' ? 'Öppningsbart' : 'Fast'}</dd></div>
              {sel.func === 'hinged' && <div className="flex justify-between"><dt>Lås</dt><dd className="text-gray-300">{catalog.locks.find((l) => l.id === sel.lock)?.labelSv}</dd></div>}
              <div className="flex justify-between"><dt>Montering</dt><dd className="text-gray-300">{catalog.mountings.find((m) => m.id === sel.mounting)?.labelSv}</dd></div>
              <div className="flex justify-between"><dt>Yta</dt><dd className="text-gray-300">{catalog.surfaces.find((s) => s.id === sel.surface)?.labelSv}</dd></div>
              <div className="flex justify-between"><dt>Antal</dt><dd className="text-gray-300">{sel.quantity}</dd></div>
            </dl>
          )}

          {added && (
            <Button variant="outline" className="w-full mt-4" onClick={() => router.push('/varukorg')}>Till varukorgen</Button>
          )}
        </div>

        {/* Unsure? → consultation (no payment; we contact you) */}
        <button type="button" onClick={onConsult} className="flex items-center justify-center gap-2 w-full rounded-md border border-border py-2.5 text-sm text-gray-300 hover:border-white/30 transition-colors">
          <HelpCircle className="w-4 h-4" /> Osäker? Skicka din konfiguration
        </button>
      </aside>
    </div>
  );
}
