import Link from 'next/link';
import { Download, Clock, AlertTriangle } from 'lucide-react';
import { requireAdmin } from '@/lib/admin/auth';
import { getProductionBoard, type ProductionCard } from '@/lib/admin/production';
import PageHeader from '@/components/admin/ui/PageHeader';
import AdvanceStatusButton from '@/components/admin/AdvanceStatusButton';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

const NEXT: Record<string, { to: string; label: string } | null> = {
  paid: { to: 'in_production', label: 'Starta' },
  in_production: { to: 'ready_to_ship', label: 'Klar' },
  ready_to_ship: { to: 'shipped', label: 'Skicka' },
  shipped: null,
};

function Card({ card, status, isProduction }: { card: ProductionCard; status: string; isProduction: boolean }) {
  const next = NEXT[status];
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="flex items-center justify-between mb-2">
        {isProduction ? (
          <span className="font-mono text-sm text-white">{card.orderNumber}</span>
        ) : (
          <Link href={`/admin/orders/${card.orderNumber}`} className="font-mono text-sm text-white hover:text-primary">{card.orderNumber}</Link>
        )}
        {card.overdue ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-red-300"><AlertTriangle className="w-3 h-3" /> försenad</span>
        ) : card.dueSoon ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-300"><Clock className="w-3 h-3" /> snart</span>
        ) : null}
      </div>
      <ul className="space-y-0.5 text-xs text-gray-300 mb-2">
        {card.items.map((i, idx) => (
          <li key={idx}>Modell {i.modelCode} · {i.widthMm}×{i.heightMm} · {i.thicknessMm} mm{i.openable ? ' · öppningsbart' : ''} × {i.quantity}</li>
        ))}
      </ul>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{card.deadline ? `Deadline ${card.deadline.slice(0, 10)}` : 'Ingen deadline'}{card.city ? ` · ${card.city}` : ''}</span>
        {next && <AdvanceStatusButton orderId={card.orderId} to={next.to} label={next.label} />}
      </div>
    </div>
  );
}

export default async function ProductionPage() {
  const admin = await requireAdmin();
  const isProduction = admin.role === 'production';
  const board = await getProductionBoard();
  const total = board.columns.reduce((n, c) => n + c.cards.length, 0);

  return (
    <div>
      <PageHeader
        title="Produktion"
        subtitle={`${total} ordrar i produktionsflödet · ledtid ~${board.leadDays / 7} veckor`}
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="/admin/production/export"><Download className="w-4 h-4" /> Exportera (Börjessons)</a>
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {board.columns.map((col) => (
          <div key={col.status} className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="text-sm font-bold text-white">{col.label}</h2>
              <span className="text-xs text-muted-foreground">{col.cards.length}</span>
            </div>
            <div className="space-y-2">
              {col.cards.length === 0 ? (
                <p className="text-xs text-muted-foreground px-1 py-4 text-center">Inga ordrar.</p>
              ) : (
                col.cards.map((c) => <Card key={c.orderId} card={c} status={col.status} isProduction={isProduction} />)
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
