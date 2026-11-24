'use client';

import Link from 'next/link';
import { Trash2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/components/cart/CartProvider';
import { formatKronor } from '@/lib/money';
import type { CartItem } from '@/lib/cart/types';

const HINGE_LABEL: Record<string, string> = { top: 'överkant', bottom: 'underkant', left: 'vänster', right: 'höger' };

function itemSummary(i: CartItem): string {
  const parts = [`${i.widthMm}×${i.heightMm} mm`, `${i.thicknessMm} mm`];
  if (i.openable) parts.push(`öppningsbart (${i.hingeSide ? HINGE_LABEL[i.hingeSide] : ''})`);
  if (i.lockType) parts.push(i.lockType === 'cylinder' ? 'cylinderlås' : 'hänglås');
  return parts.filter(Boolean).join(' · ');
}

export default function VarukorgPage() {
  const { items, totals, hydrated, remove, setQuantity } = useCart();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl md:text-4xl font-black text-white mb-8">Varukorg</h1>

      {!hydrated ? (
        <p className="text-muted-foreground">Laddar …</p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-10 text-center">
          <p className="text-muted-foreground mb-6">Din varukorg är tom.</p>
          <Button asChild>
            <Link href="/konfigurator">Konfigurera ett galler <ArrowRight className="w-4 h-4" /></Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
          <ul className="space-y-4">
            {items.map((i) => (
              <li key={i.id} className="rounded-lg border border-border bg-card p-5 flex gap-4">
                <div className="flex-1">
                  <h2 className="font-bold text-white">{i.modelName}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{itemSummary(i)}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <label className="text-xs text-muted-foreground">Antal</label>
                    <input
                      type="number"
                      min={1}
                      value={i.quantity}
                      onChange={(e) => setQuantity(i.id, Number(e.target.value))}
                      className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
                    />
                  </div>
                </div>
                <div className="text-right flex flex-col justify-between">
                  <div>
                    <div className="font-bold text-white">{formatKronor(i.unitInclMomsOre * i.quantity)}</div>
                    <div className="text-xs text-muted-foreground">inkl. moms</div>
                  </div>
                  <button
                    onClick={() => remove(i.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors self-end"
                    aria-label="Ta bort"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="lg:sticky lg:top-24 h-fit rounded-lg border border-border bg-card p-5">
            <h2 className="font-bold text-white mb-4">Sammanfattning</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground"><dt>Delsumma (exkl. moms)</dt><dd>{formatKronor(totals.exMomsOre)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Moms</dt><dd>{formatKronor(totals.vatOre)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Frakt</dt><dd>Beräknas i kassan</dd></div>
              <div className="flex justify-between text-white font-bold text-base pt-2 border-t border-border"><dt>Totalt (inkl. moms)</dt><dd>{formatKronor(totals.inclMomsOre)}</dd></div>
            </dl>
            <Button asChild className="w-full mt-5" size="lg">
              <Link href="/kassa">Till kassan <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <p className="text-[11px] text-muted-foreground mt-3">Frakt tillkommer. Leverans ca 4 veckor efter godkänd ritning och betalning.</p>
          </div>
        </div>
      )}
    </div>
  );
}
