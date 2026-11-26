'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { updateCompanySettings, updateInstallationSettings } from '@/lib/admin/settingsActions';
import type { CompanySettings, InstallationSettings } from '@/lib/admin/settings';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const lbl = 'block';
const lblText = 'text-xs text-muted-foreground';

export function CompanyForm({ initial }: { initial: CompanySettings }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CompanySettings>(k: K, val: CompanySettings[K]) => setV((p) => ({ ...p, [k]: val }));

  async function save() {
    setBusy(true);
    const res = await updateCompanySettings({
      ...v,
      warrantyYears: Number(v.warrantyYears) || 0,
      deliveryWeeks: Number(v.deliveryWeeks) || 1,
    });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparat.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={lbl}><span className={lblText}>Varumärke</span><input className={field} value={v.brandName} onChange={(e) => set('brandName', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Juridiskt namn</span><input className={field} value={v.legalName} onChange={(e) => set('legalName', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Organisationsnummer</span><input className={field} value={v.orgNumber} onChange={(e) => set('orgNumber', e.target.value)} placeholder="556000-0000" /></label>
        <label className={lbl}><span className={lblText}>Momsregistreringsnummer</span><input className={field} value={v.vatNumber} onChange={(e) => set('vatNumber', e.target.value)} placeholder="SE556000000001" /></label>
        <label className={lbl}><span className={lblText}>E-post</span><input className={field} value={v.email} onChange={(e) => set('email', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Telefon</span><input className={field} value={v.phone} onChange={(e) => set('phone', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Bankgiro</span><input className={field} value={v.bankgiro} onChange={(e) => set('bankgiro', e.target.value)} placeholder="123-4567" /></label>
        <label className={lbl}><span className={lblText}>Tillverkningspartner</span><input className={field} value={v.manufacturingPartner} onChange={(e) => set('manufacturingPartner', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Garanti (år)</span><input type="number" className={field} value={v.warrantyYears} onChange={(e) => set('warrantyYears', Number(e.target.value) as CompanySettings['warrantyYears'])} /></label>
        <label className={lbl}><span className={lblText}>Leveranstid (veckor)</span><input type="number" className={field} value={v.deliveryWeeks} onChange={(e) => set('deliveryWeeks', Number(e.target.value) as CompanySettings['deliveryWeeks'])} /></label>
        <label className={lbl}><span className={lblText}>Monteringsområde</span><input className={field} value={v.installationArea} onChange={(e) => set('installationArea', e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Leveransområde</span><input className={field} value={v.deliveryArea} onChange={(e) => set('deliveryArea', e.target.value)} /></label>
      </div>
      {!v.bankgiro && <p className="text-xs text-amber-300">Bankgiro är tomt — manuella betalningsförfrågningar visar inga betalningsuppgifter.</p>}
      <div className="flex justify-end"><Button onClick={save} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara företagsuppgifter'}</Button></div>
      <p className="text-xs text-muted-foreground">Leveranstid styr produktionsdeadlines. Moms och priser ändras under <strong>Modeller &amp; priser</strong>.</p>
    </div>
  );
}

export function InstallationForm({ initial }: { initial: InstallationSettings }) {
  const router = useRouter();
  const [label, setLabel] = useState(initial.label);
  const [prefixes, setPrefixes] = useState(initial.prefixes.join(', '));
  const [priceKr, setPriceKr] = useState(String(Math.round(initial.priceOre / 100)));
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const list = prefixes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    const res = await updateInstallationSettings({ label, prefixes: list, priceOre: Math.round((Number(priceKr) || 0) * 100) });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparat.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={lbl}><span className={lblText}>Områdesnamn</span><input className={field} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className={lbl}><span className={lblText}>Pris (kr inkl. moms)</span><input type="number" className={field} value={priceKr} onChange={(e) => setPriceKr(e.target.value)} /></label>
        <label className={`${lbl} sm:col-span-2`}><span className={lblText}>Postnummerprefix (2–3 siffror, kommaseparerade)</span><input className={field} value={prefixes} onChange={(e) => setPrefixes(e.target.value)} placeholder="40, 41, 42, 43, 44, 45, 46, 47" /></label>
      </div>
      <div className="flex justify-end"><Button onClick={save} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara montering'}</Button></div>
      <p className="text-xs text-muted-foreground">Montering erbjuds i kassan endast för leveransadresser vars postnummer börjar med något av prefixen.</p>
    </div>
  );
}
