import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';

type Hue = 'green' | 'amber' | 'blue' | 'red' | 'gray';

const HUE: Record<Hue, string> = {
  green: 'bg-green-500/15 text-green-300 border-green-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  blue: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  red: 'bg-red-500/15 text-red-300 border-red-500/30',
  gray: 'bg-white/10 text-gray-300 border-white/15',
};

const ORDER_HUE: Record<string, Hue> = {
  draft: 'gray', placed: 'blue', drawing_in_progress: 'amber', awaiting_customer_approval: 'amber',
  approved: 'green', awaiting_payment: 'amber', paid: 'green', invoiced: 'blue', in_production: 'blue',
  ready_to_ship: 'blue', shipped: 'blue', delivered: 'green', completed: 'green', cancelled: 'red',
  refunded: 'red', on_hold: 'amber',
};

const QUOTE: Record<string, { label: string; hue: Hue }> = {
  new: { label: 'Ny', hue: 'amber' }, priced: { label: 'Prissatt', hue: 'blue' },
  sent: { label: 'Skickad', hue: 'blue' }, accepted: { label: 'Accepterad', hue: 'green' },
  contacted: { label: 'Kontaktad', hue: 'blue' }, agreed: { label: 'Överenskommen', hue: 'green' },
  awaiting_payment: { label: 'Väntar betalning', hue: 'amber' }, paid: { label: 'Betald', hue: 'green' },
  converted: { label: 'Konverterad', hue: 'green' }, declined: { label: 'Avböjd', hue: 'red' },
  expired: { label: 'Utgången', hue: 'red' }, closed: { label: 'Stängd', hue: 'gray' },
};

const PAYMENT: Record<string, { label: string; hue: Hue }> = {
  pending: { label: 'Väntande', hue: 'amber' }, succeeded: { label: 'Genomförd', hue: 'green' },
  failed: { label: 'Misslyckad', hue: 'red' }, refunded: { label: 'Återbetald', hue: 'red' },
  cancelled: { label: 'Avbruten', hue: 'gray' },
};

/** Status pill — Swedish label + a status hue distinct from the brand red. */
export default function StatusBadge({ kind, status }: { kind: 'order' | 'quote' | 'payment'; status: string }) {
  let label = status;
  let hue: Hue = 'gray';
  if (kind === 'order') { label = ORDER_STATUS_LABEL_SV[status as keyof typeof ORDER_STATUS_LABEL_SV] ?? status; hue = ORDER_HUE[status] ?? 'gray'; }
  else if (kind === 'quote') { label = QUOTE[status]?.label ?? status; hue = QUOTE[status]?.hue ?? 'gray'; }
  else { label = PAYMENT[status]?.label ?? status; hue = PAYMENT[status]?.hue ?? 'gray'; }

  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${HUE[hue]}`}>{label}</span>;
}
