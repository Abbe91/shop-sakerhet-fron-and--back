'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/components/cart/CartProvider';
import { formatKronor } from '@/lib/money';
import { previewCheckout, createOrder, checkInvoiceEligibility } from '@/lib/orders/actions';
import type { CheckoutPreview } from '@/lib/orders/actionTypes';
import type { CheckoutItemInput } from '@/lib/orders/checkoutSchema';

export default function CheckoutForm() {
  const router = useRouter();
  const { items, totals, hydrated, clear } = useCart();

  const [customerType, setCustomerType] = useState<'private' | 'business'>('private');
  const [email, setEmail] = useState('');
  const [postcode, setPostcode] = useState('');
  const [wantsInstallation, setWantsInstallation] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'invoice'>('online');
  const [invoice, setInvoice] = useState<{ eligible: boolean; termsDays: number }>({ eligible: false, termsDays: 30 });
  const [discountInput, setDiscountInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkoutItems = useMemo<CheckoutItemInput[]>(
    () =>
      items.map((i) => ({
        modelCode: i.modelCode,
        widthMm: i.widthMm,
        heightMm: i.heightMm,
        thicknessMm: i.thicknessMm,
        quantity: i.quantity,
        openable: i.openable,
        hingeSide: i.hingeSide,
        openingDirection: i.openingDirection,
        lockType: i.lockType,
        mounting: i.mounting,
        vinkeljarn: i.vinkeljarn,
        placement: i.placement,
        wallMaterial: i.wallMaterial,
        screwHoleMm: i.screwHoleMm,
        surface: i.surface,
        ralCode: i.ralCode,
        extraRustProtection: i.extraRustProtection,
        addOns: i.addOns,
      })),
    [items],
  );

  // Live server-side preview (authoritative totals + shipping + installation availability).
  const seq = useRef(0);
  useEffect(() => {
    if (checkoutItems.length === 0) {
      setPreview(null);
      return;
    }
    const id = ++seq.current;
    setPreviewing(true);
    const timer = setTimeout(async () => {
      const p = await previewCheckout({ items: checkoutItems, postcode, wantsInstallation, customerType, discountCode: appliedCode });
      if (id === seq.current) {
        setPreview(p);
        setPreviewing(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [checkoutItems, postcode, wantsInstallation, customerType, appliedCode]);

  // B2B invoice eligibility — checked server-side by e-mail (admin's invoice_enabled flag).
  const eligSeq = useRef(0);
  useEffect(() => {
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (customerType !== 'business' || !valid) {
      setInvoice({ eligible: false, termsDays: 30 });
      return;
    }
    const id = ++eligSeq.current;
    const timer = setTimeout(async () => {
      const r = await checkInvoiceEligibility(email);
      if (id === eligSeq.current) setInvoice(r);
    }, 400);
    return () => clearTimeout(timer);
  }, [email, customerType]);

  // Keep the chosen method valid — fall back to online whenever invoice isn't offered.
  useEffect(() => {
    if (!invoice.eligible && paymentMethod === 'invoice') setPaymentMethod('online');
  }, [invoice.eligible, paymentMethod]);

  if (hydrated && items.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-10 text-center">
        <p className="text-muted-foreground mb-6">Din varukorg är tom.</p>
        <Button asChild><Link href="/konfigurator">Konfigurera ett galler <ArrowRight className="w-4 h-4" /></Link></Button>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await createOrder({
      customerType,
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      companyName: String(fd.get('companyName') ?? ''),
      orgNumber: String(fd.get('orgNumber') ?? ''),
      reference: String(fd.get('reference') ?? ''),
      deliveryAddress: {
        name: String(fd.get('addrName') ?? ''),
        line1: String(fd.get('line1') ?? ''),
        line2: String(fd.get('line2') ?? ''),
        postcode: String(fd.get('postcode') ?? ''),
        city: String(fd.get('city') ?? ''),
        country: 'SE',
      },
      wantsInstallation,
      discountCode: appliedCode,
      marketingConsent: fd.get('marketingConsent') === 'on',
      utmCampaign: (typeof window !== 'undefined' && localStorage.getItem('utm_campaign')) || '',
      paymentMethod: customerType === 'business' && invoice.eligible ? paymentMethod : 'online',
      specConfirmed: fd.get('specConfirmed') === 'on',
      termsAccepted: fd.get('terms') === 'on',
      angerrattAck: fd.get('angerratt') === 'on',
      items: checkoutItems,
    });
    if (res.ok) {
      const email = String(fd.get('email') ?? '');
      clear();
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl; // → Stripe Checkout (paid confirmed via webhook)
        return;
      }
      router.push(`/order/${res.orderNumber}?email=${encodeURIComponent(email)}`);
    } else {
      setSubmitting(false);
      setError(res.error);
    }
  }

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">
      <div className="space-y-8">
        {/* Customer type */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Kund</h2>
          <div className="inline-flex rounded-md border border-border p-0.5 mb-4">
            {([['private', 'Privat'], ['business', 'Företag']] as const).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setCustomerType(v)} className={`px-4 py-1.5 text-sm font-medium rounded ${customerType === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{label}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block"><span className="text-xs text-muted-foreground">Namn *</span><input name="name" className={field} required /></label>
            <label className="block"><span className="text-xs text-muted-foreground">E-post *</span><input name="email" type="email" className={field} required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Telefon</span><input name="phone" className={field} /></label>
            {customerType === 'business' && (
              <>
                <label className="block"><span className="text-xs text-muted-foreground">Företag *</span><input name="companyName" className={field} required /></label>
                <label className="block"><span className="text-xs text-muted-foreground">Organisationsnummer</span><input name="orgNumber" placeholder="556000-0000" className={field} /></label>
                <label className="block"><span className="text-xs text-muted-foreground">Referens</span><input name="reference" className={field} /></label>
              </>
            )}
          </div>
        </section>

        {/* Delivery address */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Leveransadress</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Mottagare *</span><input name="addrName" className={field} required /></label>
            <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Adress *</span><input name="line1" className={field} required /></label>
            <label className="block sm:col-span-2"><span className="text-xs text-muted-foreground">Adress rad 2</span><input name="line2" className={field} /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Postnummer *</span>
              <input name="postcode" className={field} required value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="411 15" /></label>
            <label className="block"><span className="text-xs text-muted-foreground">Ort *</span><input name="city" className={field} required /></label>
          </div>
        </section>

        {/* Installation (Gothenburg only) */}
        {preview?.installationAvailable && (
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Montering</h2>
            <label className="flex items-start gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={wantsInstallation} onChange={(e) => setWantsInstallation(e.target.checked)} className="mt-1" />
              <span>Lägg till montering i {preview.installationArea} (+{formatKronor(preview.installationPriceOre)} inkl. moms)</span>
            </label>
          </section>
        )}

        {/* Payment method — invoice only for admin-approved B2B customers */}
        {customerType === 'business' && invoice.eligible && (
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Betalsätt</h2>
            <div className="space-y-2">
              <label className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${paymentMethod === 'online' ? 'border-primary bg-primary/5' : 'border-border'}`}>
                <input type="radio" name="paymentMethod" checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')} className="mt-1" />
                <span className="text-sm text-gray-300"><span className="text-white font-medium">Betala direkt</span> — kort, Swish eller Klarna. Produktionen startar efter betalning.</span>
              </label>
              <label className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${paymentMethod === 'invoice' ? 'border-primary bg-primary/5' : 'border-border'}`}>
                <input type="radio" name="paymentMethod" checked={paymentMethod === 'invoice'} onChange={() => setPaymentMethod('invoice')} className="mt-1" />
                <span className="text-sm text-gray-300"><span className="text-white font-medium">Faktura</span> — {invoice.termsDays} dagar netto. En faktura skickas till din e-post/adress.</span>
              </label>
            </div>
          </section>
        )}

        {/* Spec summary — what the customer confirms */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Specifikation</h2>
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.id} className="rounded-md border border-border bg-card px-3 py-2 text-sm text-gray-300">
                <span className="text-white font-medium">{i.modelName}</span> · {i.widthMm}×{i.heightMm} mm · {i.thicknessMm} mm
                {i.openable ? ` · öppningsbart${i.hingeSide ? ` (${i.hingeSide})` : ''}` : ' · fast'}
                {i.lockType ? ` · ${i.lockType === 'cylinder' ? 'cylinderlås' : 'hänglås'}` : ''} · {i.quantity} st
              </li>
            ))}
          </ul>
        </section>

        {/* Discount code */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Rabattkod</h2>
          {appliedCode && preview && preview.discountInclOre > 0 ? (
            <div className="flex items-center justify-between rounded-md border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm">
              <span className="text-green-300">Rabattkod <span className="font-mono font-medium">{preview.discountCode || appliedCode}</span> tillämpad (−{formatKronor(preview.discountInclOre)}).</span>
              <button type="button" onClick={() => { setAppliedCode(''); setDiscountInput(''); }} className="text-muted-foreground hover:text-white text-xs underline">Ta bort</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="Ange kod"
                className={`${field} font-mono uppercase max-w-[200px]`}
              />
              <Button type="button" variant="outline" onClick={() => setAppliedCode(discountInput.trim())} disabled={discountInput.trim().length < 2}>Använd</Button>
            </div>
          )}
          {appliedCode && preview?.discountReason && (
            <p className="mt-2 text-sm text-destructive">{preview.discountReason}</p>
          )}
        </section>

        {/* Terms */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Bekräfta &amp; villkor</h2>
          <label className="flex items-start gap-2 text-sm text-gray-300">
            <input type="checkbox" name="specConfirmed" className="mt-1" required />
            <span>Jag har kontrollerat måtten och godkänner att gallret tillverkas enligt specifikationen ovan.</span>
          </label>
          <label className="flex items-start gap-2 text-sm text-gray-300">
            <input type="checkbox" name="terms" className="mt-1" required />
            <span>Jag accepterar <Link href="/kopvillkor" className="text-primary hover:underline">köpvillkoren</Link> och <Link href="/integritetspolicy" className="text-primary hover:underline">integritetspolicyn</Link>.</span>
          </label>
          <label className="flex items-start gap-2 text-sm text-gray-300">
            <input type="checkbox" name="angerratt" className="mt-1" required />
            <span>Jag förstår att måttbeställda galler är specialtillverkade och <strong className="text-gray-200">inte omfattas av 14 dagars ångerrätt</strong> (Distansavtalslagen 2 kap. 11 § p.3).</span>
          </label>
          <label className="flex items-start gap-2 text-sm text-gray-300">
            <input type="checkbox" name="marketingConsent" className="mt-1" />
            <span>Ja, jag vill få erbjudanden och nyheter från Säkerhetab via e-post. (Frivilligt — du kan avregistrera dig när som helst.)</span>
          </label>
        </section>
      </div>

      {/* Summary */}
      <div className="lg:sticky lg:top-24 h-fit rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold text-white mb-4">Sammanfattning</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground"><dt>Delsumma (exkl. moms)</dt><dd>{formatKronor((preview?.subtotalOre ?? totals.exMomsOre))}</dd></div>
          <div className="flex justify-between text-muted-foreground"><dt>Frakt</dt><dd>{previewing ? '…' : !postcode ? 'Ange postnr' : preview?.shippable ? formatKronor(preview.shippingInclOre) : '—'}</dd></div>
          {preview && preview.installationOre > 0 && (
            <div className="flex justify-between text-muted-foreground"><dt>Montering</dt><dd>{formatKronor(preview.installationPriceOre)}</dd></div>
          )}
          {preview && preview.discountInclOre > 0 && (
            <div className="flex justify-between text-green-300"><dt>Rabatt{preview.discountCode ? ` (${preview.discountCode})` : ''}</dt><dd>−{formatKronor(preview.discountInclOre)}</dd></div>
          )}
          <div className="flex justify-between text-muted-foreground"><dt>Moms</dt><dd>{formatKronor(preview?.vatOre ?? totals.vatOre)}</dd></div>
          <div className="flex justify-between text-white font-bold text-base pt-2 border-t border-border"><dt>Totalt (inkl. moms)</dt><dd>{formatKronor(preview?.totalOre ?? totals.inclMomsOre)}</dd></div>
        </dl>

        {error && <p className="text-sm text-destructive mt-4">{error}</p>}

        {(() => {
          const payByInvoice = customerType === 'business' && invoice.eligible && paymentMethod === 'invoice';
          return (
            <>
              <Button type="submit" className="w-full mt-5" size="lg" disabled={submitting || !hydrated || items.length === 0}>
                {submitting ? (<><Loader2 className="w-4 h-4 animate-spin" /> {payByInvoice ? 'Skickar beställning …' : 'Till betalning …'}</>) : payByInvoice ? 'Slutför beställning' : 'Till betalning'}
              </Button>
              <p className="text-[11px] text-muted-foreground mt-3">
                {payByInvoice
                  ? `Vi skickar en faktura med ${invoice.termsDays} dagars betalningsvillkor. Gallret tillverkas enligt överenskommelse. Leverans ca 4 veckor.`
                  : 'Du betalar säkert med kort, Swish eller Klarna. Gallret tillverkas efter betalning. Leverans ca 4 veckor.'}
              </p>
            </>
          );
        })()}
      </div>
    </form>
  );
}
