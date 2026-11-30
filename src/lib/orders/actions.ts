'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rateLimit';
import { renderTemplate } from '@/lib/integrations/email';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { getOnlineProvider, getPaymentProviderFor, stripeConfigured } from '@/lib/integrations/payment';
import { checkoutSchema, checkoutItemSchema } from './checkoutSchema';
import { computeCheckout } from './compute.server';
import { incrementDiscountUsage } from './discounts.server';
import { getInvoiceEligibility } from './invoiceEligibility';
import { ensureOrderDocument } from '@/lib/billing/documents';
import { recordConsent } from '@/lib/marketing/consent';
import type { CheckoutPreview, CreateOrderResult } from './actionTypes';

function clientIp(): string {
  const h = headers();
  const fwd = h.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip'))?.trim() || 'unknown';
}

const previewSchema = z.object({
  items: z.array(checkoutItemSchema).default([]),
  postcode: z.string().trim().default(''),
  wantsInstallation: z.boolean().default(false),
  customerType: z.enum(['private', 'business']).default('private'),
  discountCode: z.string().trim().max(40).default(''),
});

/** Server-side checkout preview — authoritative totals, shipping and installation availability. */
export async function previewCheckout(input: unknown): Promise<CheckoutPreview | null> {
  const parsed = previewSchema.safeParse(input);
  if (!parsed.success || parsed.data.items.length === 0) return null;

  const c = await computeCheckout(parsed.data.items, parsed.data.postcode, parsed.data.wantsInstallation, {
    customerType: parsed.data.customerType,
    discountCode: parsed.data.discountCode,
  });
  return {
    itemCount: parsed.data.items.reduce((s, i) => s + i.quantity, 0),
    subtotalOre: c.totals.subtotalOre,
    shippingOre: c.totals.shippingOre,
    installationOre: c.totals.installationOre,
    discountOre: c.totals.discountOre,
    vatOre: c.totals.vatOre,
    totalOre: c.totals.totalOre,
    shippingInclOre: c.shippingInclOre,
    shippingMethod: c.shippingMethod,
    shippable: c.shippable,
    installationAvailable: c.installationAvailable,
    installationArea: c.installationArea,
    installationPriceOre: c.installationPriceOre,
    discountCode: c.discountCode,
    discountInclOre: c.discountInclOre,
    discountReason: c.discountReason,
  };
}

/** Is this e-mail approved for B2B invoice purchase? Used to show the invoice option at checkout. */
export async function checkInvoiceEligibility(email: unknown): Promise<{ eligible: boolean; termsDays: number }> {
  const parsed = z.string().trim().email().safeParse(email);
  if (!parsed.success) return { eligible: false, termsDays: 30 };
  return getInvoiceEligibility(parsed.data);
}

/** Place an order. Recomputes all prices server-side; never trusts client amounts. */
export async function createOrder(input: unknown): Promise<CreateOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig beställning' };
  }
  if (!(await checkRateLimit(`checkout:${clientIp()}`, 10, 3600))) {
    return { ok: false, error: 'För många försök. Försök igen senare.' };
  }
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig just nu.' };

  const d = parsed.data;
  const c = await computeCheckout(d.items, d.deliveryAddress.postcode, d.wantsInstallation, {
    customerType: d.customerType,
    discountCode: d.discountCode,
  });
  if (!c.shippable) {
    return { ok: false, error: 'Vi kunde inte beräkna frakt till den adressen. Kontakta oss.' };
  }

  // Guest customer (accounts can later claim by email).
  const { data: customer } = await supabaseAdmin
    .from('customers')
    .insert({
      type: d.customerType,
      full_name: d.name,
      email: d.email,
      phone: d.phone,
      company_name: d.companyName,
      org_number: d.orgNumber,
    })
    .select('id')
    .single();

  const customerSnapshot = {
    name: d.name,
    email: d.email,
    phone: d.phone,
    type: d.customerType,
    company_name: d.companyName,
    org_number: d.orgNumber,
  };

  const now = new Date().toISOString();
  const { data: order, error: orderErr } = await supabaseAdmin
    .from('orders')
    .insert({
      customer_id: (customer as { id: string } | null)?.id ?? null,
      type: d.customerType,
      status: 'placed',
      customer_snapshot: customerSnapshot,
      delivery_address: d.deliveryAddress,
      invoice_address: d.deliveryAddress,
      subtotal_ore: c.totals.subtotalOre,
      shipping_ore: c.totals.shippingOre,
      installation_ore: c.totals.installationOre,
      installation_opted: c.installationInclOre > 0,
      shipping_method: c.shippingMethod ?? '',
      discount_code: c.discountCode,
      discount_ore: c.totals.discountOre,
      vat_ore: c.totals.vatOre,
      total_ore: c.totals.totalOre,
      terms_accepted: true,
      angerratt_ack: true,
      // Proof the customer checked the measurements and approved the spec (no drawing wait).
      spec_confirmed_at: now,
      spec_confirmed_ip: clientIp(),
      utm_campaign: d.utmCampaign,
      reference: d.reference,
      placed_at: now,
    })
    .select('id, order_number')
    .single();

  if (orderErr || !order) return { ok: false, error: 'Kunde inte lägga ordern. Försök igen.' };
  const o = order as { id: string; order_number: string };

  await supabaseAdmin.from('order_items').insert(
    c.lines.map((l) => ({
      order_id: o.id,
      model_code: l.item.modelCode,
      config: {
        widthMm: l.item.widthMm,
        heightMm: l.item.heightMm,
        thicknessMm: l.item.thicknessMm,
        openable: l.item.openable,
        hingeSide: l.item.hingeSide,
        openingDirection: l.item.openingDirection,
        lockType: l.item.lockType,
        mounting: l.item.mounting,
        vinkeljarn: l.item.vinkeljarn,
        placement: l.item.placement,
        wallMaterial: l.item.wallMaterial,
        screwHoleMm: l.item.screwHoleMm,
        surface: l.item.surface,
        ralCode: l.item.ralCode,
        extraRustProtection: l.item.extraRustProtection,
        addOns: l.item.addOns,
        quantity: l.item.quantity,
      },
      quantity: l.item.quantity,
      unit_incl_moms_ore: l.unitInclOre,
      unit_ex_moms_ore: l.unitExOre,
      vat_rate: c.vatRate,
      line_total_ore: l.lineTotalOre,
    })),
  );

  await supabaseAdmin.from('order_events').insert([
    { order_id: o.id, from_status: null, to_status: 'placed', actor: { kind: 'customer' }, note: 'Order lagd via webbshoppen (spec godkänd)' },
    { order_id: o.id, from_status: 'placed', to_status: 'awaiting_payment', actor: { kind: 'system' }, note: 'Väntar på betalning' },
  ]);
  await supabaseAdmin.from('orders').update({ status: 'awaiting_payment' }).eq('id', o.id);

  // Count the redemption once the order is committed.
  if (c.appliedDiscount) await incrementDiscountUsage(c.appliedDiscount.id);

  // Explicit marketing consent (unchecked box ticked at checkout) — best-effort, proof-logged.
  if (d.marketingConsent) {
    await recordConsent({
      email: d.email, name: d.name, source: 'checkout', ip: clientIp(),
      customerId: (customer as { id: string } | null)?.id ?? null,
      city: d.deliveryAddress.city, postcode: d.deliveryAddress.postcode,
    });
  }

  // Order-received + admin emails (best-effort, logged to email_messages).
  try {
    const customerId = (customer as { id: string } | null)?.id ?? null;
    const tpl = await renderTemplate('order_received', { name: d.name, order_number: o.order_number });
    if (tpl) await sendLoggedEmail({ to: d.email, subject: tpl.subject, text: tpl.text, templateKey: 'order_received', orderId: o.id, customerId });
    const adminTo = process.env.ADMIN_NOTIFY_EMAIL;
    if (adminTo) {
      const adminTpl = await renderTemplate('admin_new_order', { order_number: o.order_number });
      if (adminTpl) await sendLoggedEmail({ to: adminTo, subject: adminTpl.subject, text: adminTpl.text, templateKey: 'admin_new_order', orderId: o.id });
    }
  } catch {
    /* email failure must not fail the order */
  }

  // Payment init. Order is marked paid ONLY by the Stripe webhook, never here.
  const init = { amountOre: c.totals.totalOre, orderNumber: o.order_number, customerEmail: d.email };
  let result: CreateOrderResult = { ok: true, orderNumber: o.order_number };
  try {
    // Invoice is only honoured for business customers the admin has approved (invoice_enabled).
    // Re-verified server-side — a tampered client choice falls through to online payment.
    if (d.paymentMethod === 'invoice' && d.customerType === 'business' && (await getInvoiceEligibility(d.email)).eligible) {
      const provider = await getPaymentProviderFor('business');
      const r = await provider.createPayment(o.id, init);
      result = { ok: true, orderNumber: o.order_number, instructions: r.instructions };
    } else if (stripeConfigured()) {
      const r = await getOnlineProvider().createPayment(o.id, init);
      result = { ok: true, orderNumber: o.order_number, redirectUrl: r.redirectUrl };
    } else {
      // No Stripe keys yet (dev) → manual bank-transfer instructions so the flow still completes.
      const provider = await getPaymentProviderFor('private');
      const r = await provider.createPayment(o.id, init);
      result = { ok: true, orderNumber: o.order_number, instructions: r.instructions };
    }
  } catch {
    // Order exists in awaiting_payment; customer can retry payment from the order page.
  }

  // Every order gets a numbered document (kvitto/faktura) at placement. The payment row now
  // exists (inserted above), so the document picks the right kind/method. Best-effort.
  try { await ensureOrderDocument(o.id); } catch { /* document is also backfillable in admin */ }
  return result;
}
