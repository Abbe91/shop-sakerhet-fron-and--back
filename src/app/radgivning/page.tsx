'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatKronor } from '@/lib/money';
import { readConsultHandoff, clearConsultHandoff, type ConsultConfig } from '@/lib/consultations/handoff';
import { submitConsultation } from '@/lib/consultations/submit';

export default function RadgivningPage() {
  const router = useRouter();
  const [config, setConfig] = useState<ConsultConfig | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfig(readConsultHandoff());
    setLoaded(true);
  }, []);

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!config) return;
    setPending(true);
    setError(null);
    const fd = new FormData(e.currentTarget);

    // Optional photo upload first.
    let photoPath = '';
    const photo = fd.get('photo');
    if (photo instanceof File && photo.size > 0) {
      const up = new FormData();
      up.append('file', photo);
      const res = await fetch('/api/consultation/upload', { method: 'POST', body: up });
      if (res.ok) photoPath = (await res.json()).path;
      else {
        setPending(false);
        setError((await res.json().catch(() => ({}))).error ?? 'Uppladdning misslyckades.');
        return;
      }
    }

    const result = await submitConsultation({
      config,
      modelName: config.modelName,
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      preferredContactTime: String(fd.get('time') ?? ''),
      note: String(fd.get('note') ?? ''),
      photoPath,
      marketingConsent: fd.get('marketingConsent') === 'on',
    });
    setPending(false);
    if (result.ok) {
      clearConsultHandoff();
      router.push(`/radgivning/skickat?nr=${encodeURIComponent(result.quoteNumber)}`);
    } else {
      setError(result.error);
    }
  }

  if (loaded && !config) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-center">
        <HelpCircle className="w-10 h-10 text-primary mx-auto mb-4" />
        <h1 className="text-2xl font-black text-white mb-3">Ingen konfiguration hittades</h1>
        <p className="text-muted-foreground mb-6">Börja i konfiguratorn och klicka på &quot;Osäker? Skicka din konfiguration&quot;.</p>
        <Button asChild><Link href="/konfigurator">Till konfiguratorn</Link></Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl font-black text-white mb-2">Osäker? Vi hjälper dig</h1>
      <p className="text-muted-foreground mb-8">
        Skicka din konfiguration så kontaktar vi dig och går igenom mått och detaljer innan du beställer. Ingen betalning nu.
      </p>

      {config && (
        <div className="rounded-lg border border-border bg-card p-4 mb-6 text-sm">
          <div className="text-white font-medium mb-1">{config.modelName}</div>
          <div className="text-muted-foreground">
            {config.widthMm}×{config.heightMm} mm · {config.thicknessMm} mm · {config.quantity} st
            {config.unitInclMomsOre > 0 && <> · ca {formatKronor(config.unitInclMomsOre * config.quantity)} inkl. moms</>}
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block"><span className="text-xs text-muted-foreground">Namn *</span><input name="name" className={field} required /></label>
          <label className="block"><span className="text-xs text-muted-foreground">E-post *</span><input name="email" type="email" className={field} required /></label>
          <label className="block"><span className="text-xs text-muted-foreground">Telefon</span><input name="phone" className={field} /></label>
          <label className="block"><span className="text-xs text-muted-foreground">När vill du bli kontaktad?</span><input name="time" placeholder="t.ex. vardagar efter 17" className={field} /></label>
        </div>
        <label className="block"><span className="text-xs text-muted-foreground">Meddelande</span>
          <textarea name="note" rows={4} className={field} placeholder="Beskriv din situation, fönstret, väggen m.m." /></label>
        <label className="block"><span className="text-xs text-muted-foreground">Foto på fönstret/väggen (valfritt, JPEG/PNG/WebP, max 5 MB)</span>
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm text-muted-foreground mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:text-white" /></label>

        <label className="flex items-start gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="marketingConsent" className="mt-1" />
          <span>Ja, jag vill få erbjudanden och nyheter från Säkerhetab via e-post. (Frivilligt.)</span>
        </label>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? (<><Loader2 className="w-4 h-4 animate-spin" /> Skickar …</>) : 'Skicka – vi kontaktar dig'}
        </Button>
      </form>
    </div>
  );
}
