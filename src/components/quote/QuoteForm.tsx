'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { submitQuote } from '@/lib/quotes/submit';

interface ModelOption {
  code: string;
  name: string;
}

export default function QuoteForm({
  models,
  initialModel,
  designRef,
}: {
  models: ModelOption[];
  initialModel?: string;
  designRef?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quoteNumber, setQuoteNumber] = useState<string | null>(null);

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const num = (name: string) => {
      const v = fd.get(name);
      return v ? Number(v) : undefined;
    };
    const res = await submitQuote({
      modelCode: String(fd.get('modelCode') ?? ''),
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      companyName: String(fd.get('companyName') ?? ''),
      orgNumber: String(fd.get('orgNumber') ?? ''),
      widthMm: num('widthMm'),
      heightMm: num('heightMm'),
      quantity: num('quantity'),
      message: String(fd.get('message') ?? ''),
      designRef: designRef || undefined,
    });
    setPending(false);
    if (res.ok) setQuoteNumber(res.quoteNumber);
    else setError(res.error);
  }

  if (quoteNumber) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center">
        <CheckCircle2 className="w-12 h-12 text-primary mx-auto mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Tack för din förfrågan!</h2>
        <p className="text-muted-foreground">
          Vi har tagit emot din offertförfrågan <span className="text-white font-mono">{quoteNumber}</span> och
          återkommer med ett pris så snart vi kan.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {designRef && (
        <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-gray-200">
          En design från vår designer har bifogats din förfrågan.
        </p>
      )}

      <div>
        <label className="text-xs text-muted-foreground block mb-1">Modell *</label>
        <select name="modelCode" defaultValue={initialModel ?? models[0]?.code} className={field} required>
          {models.map((m) => (
            <option key={m.code} value={m.code}>{m.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <label className="block"><span className="text-xs text-muted-foreground">Bredd (mm)</span>
          <input name="widthMm" type="number" min={100} className={field} /></label>
        <label className="block"><span className="text-xs text-muted-foreground">Höjd (mm)</span>
          <input name="heightMm" type="number" min={100} className={field} /></label>
        <label className="block"><span className="text-xs text-muted-foreground">Antal</span>
          <input name="quantity" type="number" min={1} defaultValue={1} className={field} /></label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block"><span className="text-xs text-muted-foreground">Namn *</span>
          <input name="name" className={field} required /></label>
        <label className="block"><span className="text-xs text-muted-foreground">E-post *</span>
          <input name="email" type="email" className={field} required /></label>
        <label className="block"><span className="text-xs text-muted-foreground">Telefon</span>
          <input name="phone" className={field} /></label>
        <label className="block"><span className="text-xs text-muted-foreground">Företag</span>
          <input name="companyName" className={field} /></label>
        <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Organisationsnummer (företag)</span>
          <input name="orgNumber" placeholder="556000-0000" className={field} /></label>
      </div>

      <label className="block"><span className="text-xs text-muted-foreground">Meddelande</span>
        <textarea name="message" rows={4} className={field} placeholder="Beskriv ditt galler, önskemål, plats m.m." /></label>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? (<><Loader2 className="w-4 h-4 animate-spin" /> Skickar …</>) : 'Skicka offertförfrågan'}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        Genom att skicka godkänner du att vi behandlar dina uppgifter enligt vår integritetspolicy.
      </p>
    </form>
  );
}
