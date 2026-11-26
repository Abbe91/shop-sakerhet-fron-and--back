import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { OrderStatus } from '@/lib/orders/stateMachine';

/** Statuses that make up the production pipeline, in order. */
export const PRODUCTION_COLUMNS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Betald – redo att starta' },
  { status: 'in_production', label: 'I produktion' },
  { status: 'ready_to_ship', label: 'Klar för leverans' },
  { status: 'shipped', label: 'Skickad' },
];

export interface ProductionItem {
  modelCode: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  quantity: number;
  surface: string;
  openable: boolean;
}

export interface ProductionCard {
  orderId: string;
  orderNumber: string;
  placedAt: string | null;
  deadline: string | null;
  overdue: boolean;
  dueSoon: boolean;
  city: string;
  items: ProductionItem[];
}

export interface ProductionBoard {
  leadDays: number;
  columns: { status: OrderStatus; label: string; cards: ProductionCard[] }[];
}

export async function getProductionBoard(): Promise<ProductionBoard> {
  const statuses = PRODUCTION_COLUMNS.map((c) => c.status);
  if (!supabaseAdmin) return { leadDays: 28, columns: PRODUCTION_COLUMNS.map((c) => ({ ...c, cards: [] })) };

  const [{ data: orders }, { data: company }] = await Promise.all([
    supabaseAdmin.from('orders').select('id, order_number, status, placed_at, delivery_address').in('status', statuses).order('placed_at'),
    supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle(),
  ]);
  const weeks = (company as { value: { deliveryWeeks?: number } } | null)?.value?.deliveryWeeks ?? 4;
  const leadDays = weeks * 7;

  const orderRows = (orders ?? []) as { id: string; order_number: string; status: OrderStatus; placed_at: string | null; delivery_address: { city?: string } }[];

  const { data: items } = orderRows.length
    ? await supabaseAdmin.from('order_items').select('order_id, model_code, config, quantity').in('order_id', orderRows.map((o) => o.id))
    : { data: [] };
  const itemsByOrder = new Map<string, ProductionItem[]>();
  for (const it of (items ?? []) as { order_id: string; model_code: string; config: Record<string, unknown>; quantity: number }[]) {
    const arr = itemsByOrder.get(it.order_id) ?? [];
    arr.push({
      modelCode: it.model_code,
      widthMm: Number(it.config.widthMm) || 0,
      heightMm: Number(it.config.heightMm) || 0,
      thicknessMm: Number(it.config.thicknessMm) || 0,
      quantity: it.quantity,
      surface: String(it.config.surface ?? ''),
      openable: Boolean(it.config.openable),
    });
    itemsByOrder.set(it.order_id, arr);
  }

  const now = Date.now();
  const soon = 7 * 24 * 3600 * 1000;
  const toCard = (o: (typeof orderRows)[number]): ProductionCard => {
    const deadline = o.placed_at ? new Date(new Date(o.placed_at).getTime() + leadDays * 24 * 3600 * 1000) : null;
    const dl = deadline?.getTime() ?? null;
    const active = o.status !== 'shipped';
    return {
      orderId: o.id,
      orderNumber: o.order_number,
      placedAt: o.placed_at,
      deadline: deadline ? deadline.toISOString() : null,
      overdue: active && dl != null && dl < now,
      dueSoon: active && dl != null && dl >= now && dl - now < soon,
      city: o.delivery_address?.city ?? '',
      items: itemsByOrder.get(o.id) ?? [],
    };
  };

  return {
    leadDays,
    columns: PRODUCTION_COLUMNS.map((c) => ({ ...c, cards: orderRows.filter((o) => o.status === c.status).map(toCard) })),
  };
}

/** Build the Börjessons Plåt CSV for the orders currently in production (paid + in_production). */
export async function buildProductionCsv(): Promise<string> {
  if (!supabaseAdmin) return '';
  const board = await getProductionBoard();
  const rows = board.columns.filter((c) => c.status === 'paid' || c.status === 'in_production').flatMap((c) => c.cards);

  const header = ['Order', 'Status', 'Deadline', 'Modell', 'Bredd_mm', 'Hojd_mm', 'Tjocklek_mm', 'Antal', 'Yta', 'Oppningsbart'];
  const lines = [header.join(';')];
  for (const col of board.columns) {
    if (col.status !== 'paid' && col.status !== 'in_production') continue;
    for (const card of col.cards) {
      for (const it of card.items) {
        lines.push([
          card.orderNumber,
          col.label,
          card.deadline ? card.deadline.slice(0, 10) : '',
          it.modelCode,
          String(it.widthMm),
          String(it.heightMm),
          String(it.thicknessMm),
          String(it.quantity),
          it.surface,
          it.openable ? 'Ja' : 'Nej',
        ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
      }
    }
  }
  void rows;
  return lines.join('\r\n');
}
