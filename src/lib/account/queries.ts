import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { paymentInstructions } from '@/lib/integrations/payment/instructions';
import type { OrderStatus } from '@/lib/orders/stateMachine';

export interface SessionUser {
  id: string;
  email: string;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) return null;
  return { id: data.user.id, email: data.user.email };
}

export interface MyOrderSummary {
  orderNumber: string;
  status: OrderStatus;
  placedAt: string | null;
  totalOre: number;
}

export async function getMyOrders(email: string): Promise<MyOrderSummary[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('orders')
    .select('order_number, status, placed_at, total_ore, customer_snapshot')
    .ilike('customer_snapshot->>email', email)
    .order('created_at', { ascending: false });
  return ((data ?? []) as { order_number: string; status: OrderStatus; placed_at: string | null; total_ore: number }[]).map((o) => ({
    orderNumber: o.order_number,
    status: o.status,
    placedAt: o.placed_at,
    totalOre: o.total_ore,
  }));
}

export interface AccountDrawing {
  id: string;
  version: number;
  status: string;
  signedUrl: string | null;
  changeComment: string;
}

export interface AccountOrderDetail {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  type: string;
  placedAt: string | null;
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  discountOre: number;
  discountCode: string;
  vatOre: number;
  totalOre: number;
  items: { modelCode: string; config: Record<string, unknown>; quantity: number; lineTotalOre: number }[];
  events: { toStatus: OrderStatus; note: string; createdAt: string }[];
  drawing: AccountDrawing | null;
  paymentProvider: string;
  paymentInstructions: string | null;
}

/** Full order detail for the logged-in owner (email-scoped). Returns null if not theirs. */
export async function getMyOrderDetail(orderNumber: string, email: string): Promise<AccountOrderDetail | null> {
  if (!supabaseAdmin) return null;

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, type, placed_at, customer_snapshot, subtotal_ore, shipping_ore, installation_ore, discount_ore, discount_code, vat_ore, total_ore')
    .eq('order_number', orderNumber.trim())
    .ilike('customer_snapshot->>email', email)
    .maybeSingle();
  if (!order) return null;
  const o = order as {
    id: string; order_number: string; status: OrderStatus; type: string; placed_at: string | null;
    subtotal_ore: number; shipping_ore: number; installation_ore: number; discount_ore: number; discount_code: string; vat_ore: number; total_ore: number;
  };

  const [{ data: items }, { data: events }, { data: drawingRow }, { data: paymentRow }, { data: companySetting }] =
    await Promise.all([
      supabaseAdmin.from('order_items').select('model_code, config, quantity, line_total_ore').eq('order_id', o.id),
      supabaseAdmin.from('order_events').select('to_status, note, created_at').eq('order_id', o.id).order('created_at'),
      supabaseAdmin.from('drawings').select('id, version, status, file_path, change_comment').eq('order_id', o.id).order('version', { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from('payments').select('provider').eq('order_id', o.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle(),
    ]);

  let drawing: AccountDrawing | null = null;
  const dr = drawingRow as { id: string; version: number; status: string; file_path: string; change_comment: string } | null;
  if (dr) {
    let signedUrl: string | null = null;
    if (dr.file_path) {
      const { data: signed } = await supabaseAdmin.storage.from('drawings').createSignedUrl(dr.file_path, 3600);
      signedUrl = signed?.signedUrl ?? null;
    }
    drawing = { id: dr.id, version: dr.version, status: dr.status, signedUrl, changeComment: dr.change_comment };
  }

  const provider = (paymentRow as { provider: string } | null)?.provider ?? (o.type === 'business' ? 'invoice' : 'manual');
  let instructions: string | null = null;
  // Manual/invoice get bank/invoice instructions; Stripe orders get a "complete payment"
  // flow on the page instead (no bank-transfer text).
  if (o.status === 'awaiting_payment' && provider !== 'stripe') {
    const bankgiro = (companySetting as { value: { bankgiro?: string } } | null)?.value?.bankgiro ?? '';
    instructions = paymentInstructions(provider, o.total_ore, o.order_number, bankgiro);
  }

  return {
    orderId: o.id,
    orderNumber: o.order_number,
    status: o.status,
    type: o.type,
    placedAt: o.placed_at,
    subtotalOre: o.subtotal_ore,
    shippingOre: o.shipping_ore,
    installationOre: o.installation_ore,
    discountOre: o.discount_ore,
    discountCode: o.discount_code,
    vatOre: o.vat_ore,
    totalOre: o.total_ore,
    items: ((items ?? []) as { model_code: string; config: Record<string, unknown>; quantity: number; line_total_ore: number }[]).map((i) => ({
      modelCode: i.model_code,
      config: i.config,
      quantity: i.quantity,
      lineTotalOre: i.line_total_ore,
    })),
    events: ((events ?? []) as { to_status: OrderStatus; note: string; created_at: string }[]).map((e) => ({
      toStatus: e.to_status,
      note: e.note,
      createdAt: e.created_at,
    })),
    drawing,
    paymentProvider: provider,
    paymentInstructions: instructions,
  };
}
