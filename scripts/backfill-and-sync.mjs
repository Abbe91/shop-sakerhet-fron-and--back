#!/usr/bin/env node
/**
 * One-off: (1) backfill a billing document (kvitto/faktura) for every order that lacks
 * one, numbered gap-free via next_invoice_number(); (2) reconcile pending Stripe payments
 * with Stripe and mark paid orders accordingly.
 *   node scripts/backfill-and-sync.mjs
 */
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

globalThis.WebSocket ??= WebSocket;

const env = { ...process.env };
try {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#')) env[m[1]] ??= m[2];
  }
} catch {}

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

function luhn(digits) {
  let sum = 0, dbl = true;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d; dbl = !dbl;
  }
  return (10 - (sum % 10)) % 10;
}
function ocrOf(num) { const d = String(num).replace(/\D/g, '').replace(/^0+/, '') || '0'; return `${d}${luhn(d)}`; }

async function backfill() {
  const { data: orders } = await db.from('orders').select('id, customer_id, type, total_ore, vat_ore, placed_at, created_at').order('created_at');
  const { data: invs } = await db.from('invoices').select('order_id');
  const have = new Set((invs ?? []).map((i) => i.order_id));
  let created = 0;
  for (const o of orders ?? []) {
    if (have.has(o.id)) continue;
    const { data: pay } = await db.from('payments').select('provider, method').eq('order_id', o.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    const provider = pay?.provider ?? (o.type === 'business' ? 'invoice' : 'stripe');
    const isInvoice = provider === 'invoice';
    const method = pay?.method || (isInvoice ? 'invoice' : provider === 'stripe' ? 'card' : 'bankgiro');
    let dueDate = null;
    if (isInvoice) {
      let terms = 30;
      if (o.customer_id) { const { data: c } = await db.from('customers').select('invoice_terms_days').eq('id', o.customer_id).maybeSingle(); terms = c?.invoice_terms_days ?? 30; }
      const dt = new Date(o.placed_at ?? o.created_at); dt.setDate(dt.getDate() + terms); dueDate = dt.toISOString().slice(0, 10);
    }
    const { data: num } = await db.rpc('next_invoice_number');
    const invoiceNumber = num;
    await db.from('invoices').insert({
      invoice_number: invoiceNumber, order_id: o.id, customer_id: o.customer_id,
      kind: isInvoice ? 'invoice' : 'receipt', status: 'sent',
      amount_ex_moms_ore: o.total_ore - o.vat_ore, vat_ore: o.vat_ore, amount_total_ore: o.total_ore,
      due_date: dueDate, ocr: isInvoice ? ocrOf(invoiceNumber) : '', payment_method: method,
    });
    created++;
    console.log(`  + ${invoiceNumber} för order ${o.id}`);
  }
  console.log(`Backfill: ${created} dokument skapade.`);
}

async function syncStripe() {
  if (!stripe) { console.log('Stripe: ingen STRIPE_SECRET_KEY — hoppar över synk.'); return; }
  const { data: pays } = await db.from('payments').select('order_id, external_ref').eq('provider', 'stripe').eq('status', 'pending');
  const byOrder = new Map();
  for (const p of pays ?? []) if (!byOrder.has(p.order_id)) byOrder.set(p.order_id, p.external_ref);
  let paid = 0;
  for (const [orderId, sessionId] of byOrder) {
    let s;
    try { s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge.balance_transaction'] }); }
    catch (e) { console.log(`  ! ${orderId}: ${e.message}`); continue; }
    const pi = typeof s.payment_intent === 'string' ? null : s.payment_intent;
    const charge = pi && typeof pi.latest_charge !== 'string' ? pi.latest_charge : null;
    const method = charge?.payment_method_details?.type ?? null;
    const bt = charge && typeof charge.balance_transaction !== 'string' ? charge.balance_transaction : null;
    const patch = {};
    if (method) patch.method = method === 'klarna' ? 'klarna' : method === 'swish' ? 'swish' : 'card';
    if (bt?.fee) patch.fee_ore = bt.fee;
    if (pi?.id) patch.stripe_pi = pi.id;
    const isPaid = s.payment_status === 'paid' || pi?.status === 'succeeded';

    if (Object.keys(patch).length) await db.from('payments').update(patch).eq('order_id', orderId).eq('external_ref', sessionId);

    if (isPaid) {
      const { data: ord } = await db.from('orders').select('status').eq('id', orderId).maybeSingle();
      if (ord && ['awaiting_payment', 'placed'].includes(ord.status)) {
        await db.from('orders').update({ status: 'paid' }).eq('id', orderId);
        await db.from('order_events').insert({ order_id: orderId, from_status: ord.status, to_status: 'paid', actor: { kind: 'system' }, note: 'Betalning mottagen (synk)' });
        await db.from('orders').update({ status: 'in_production' }).eq('id', orderId);
        await db.from('order_events').insert({ order_id: orderId, from_status: 'paid', to_status: 'in_production', actor: { kind: 'system' }, note: 'Skickad till produktion' });
      }
      await db.from('payments').update({ status: 'succeeded' }).eq('order_id', orderId).eq('status', 'pending');
      await db.from('invoices').update({ status: 'paid', paid_at: new Date().toISOString(), payment_method: patch.method ?? 'card' }).eq('order_id', orderId);
      paid++;
      console.log(`  ✓ order ${orderId} → betald (${patch.method ?? 'kort'})`);
    } else {
      console.log(`  – order ${orderId}: Stripe-status ${s.payment_status}/${pi?.status ?? '-'}`);
    }
  }
  console.log(`Stripe-synk: ${paid} av ${byOrder.size} markerade som betalda.`);
}

await backfill();
await syncStripe();
process.exit(0);
