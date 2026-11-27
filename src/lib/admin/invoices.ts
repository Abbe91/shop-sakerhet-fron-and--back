import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface PaymentRow {
  id: string;
  orderId: string;
  orderNumber: string;
  provider: string;
  status: string;
  amountOre: number;
  createdAt: string;
}

export async function listPayments(): Promise<PaymentRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('payments')
    .select('id, order_id, provider, status, amount_ore, created_at, orders(order_number)')
    .order('created_at', { ascending: false })
    .limit(200);
  return ((data ?? []) as unknown as { id: string; order_id: string; provider: string; status: string; amount_ore: number; created_at: string; orders: { order_number: string }[] | null }[]).map((p) => ({
    id: p.id, orderId: p.order_id, orderNumber: p.orders?.[0]?.order_number ?? '', provider: p.provider, status: p.status, amountOre: p.amount_ore, createdAt: p.created_at,
  }));
}

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  status: string;
  amountTotalOre: number;
  dueDate: string | null;
  createdAt: string;
}

export async function listInvoices(): Promise<InvoiceRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('invoices')
    .select('id, invoice_number, order_id, status, amount_total_ore, due_date, created_at, orders(order_number)')
    .order('created_at', { ascending: false })
    .limit(200);
  return ((data ?? []) as unknown as { id: string; invoice_number: string; order_id: string; status: string; amount_total_ore: number; due_date: string | null; created_at: string; orders: { order_number: string }[] | null }[]).map((i) => ({
    id: i.id, invoiceNumber: i.invoice_number, orderId: i.order_id, orderNumber: i.orders?.[0]?.order_number ?? '', status: i.status, amountTotalOre: i.amount_total_ore, dueDate: i.due_date, createdAt: i.created_at,
  }));
}

export interface InvoicePdfData {
  invoiceNumber: string;
  kind: string;
  status: string;
  ocr: string;
  paymentMethod: string;
  dueDate: string | null;
  createdAt: string;
  orderNumber: string;
  customer: { name?: string; email?: string; company_name?: string; org_number?: string };
  exMomsOre: number;
  vatOre: number;
  totalOre: number;
  lines: { label: string; lineTotalOre: number }[];
}

export async function getInvoiceForPdf(id: string): Promise<InvoicePdfData | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('invoices')
    .select('invoice_number, kind, status, ocr, payment_method, due_date, created_at, order_id, amount_ex_moms_ore, vat_ore, amount_total_ore, orders(order_number, customer_snapshot)')
    .eq('id', id)
    .maybeSingle();
  if (!data) return null;
  const inv = data as unknown as {
    invoice_number: string; kind: string; status: string; ocr: string; payment_method: string; due_date: string | null; created_at: string; order_id: string;
    amount_ex_moms_ore: number; vat_ore: number; amount_total_ore: number;
    orders: { order_number: string; customer_snapshot: Record<string, unknown> }[] | null;
  };
  const order = inv.orders?.[0] ?? null;

  const { data: items } = await supabaseAdmin.from('order_items').select('model_code, config, quantity, line_total_ore').eq('order_id', inv.order_id);
  const lines = ((items ?? []) as { model_code: string; config: Record<string, unknown>; quantity: number; line_total_ore: number }[]).map((i) => ({
    label: `Modell ${i.model_code} · ${String(i.config.widthMm)}×${String(i.config.heightMm)} mm · ${String(i.config.thicknessMm)} mm × ${i.quantity}`,
    lineTotalOre: i.line_total_ore,
  }));

  return {
    invoiceNumber: inv.invoice_number,
    kind: inv.kind,
    status: inv.status,
    ocr: inv.ocr,
    paymentMethod: inv.payment_method,
    dueDate: inv.due_date,
    createdAt: inv.created_at,
    orderNumber: order?.order_number ?? '',
    customer: (order?.customer_snapshot as InvoicePdfData['customer']) ?? {},
    exMomsOre: inv.amount_ex_moms_ore,
    vatOre: inv.vat_ore,
    totalOre: inv.amount_total_ore,
    lines,
  };
}

/** CSV of all invoices (for accounting import). */
export async function buildInvoicesCsv(): Promise<string> {
  const rows = await listInvoices();
  const header = ['Fakturanr', 'Order', 'Status', 'Forfallodatum', 'Belopp_inkl_moms_kr'];
  const lines = [header.join(';')];
  for (const r of rows) {
    lines.push([r.invoiceNumber, r.orderNumber, r.status, r.dueDate ?? '', String(Math.round(r.amountTotalOre / 100))].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
  }
  return lines.join('\r\n');
}
