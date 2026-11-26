'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { refundOrderPayment } from '@/lib/admin/invoiceActions';
import { oreToKronor } from '@/lib/money';

/** Refund an order's payment — full by default, or a partial amount. Confirms first. */
export default function RefundControl({ orderId, totalOre, compact }: { orderId: string; totalOre: number; compact?: boolean }) {
  const router = useRouter();
  const [amountKr, setAmountKr] = useState(String(Math.round(oreToKronor(totalOre))));
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const amountOre = Math.round(Number(amountKr) * 100);
  const full = amountOre >= totalOre;

  async function doRefund() {
    setPending(true);
    const res = await refundOrderPayment(orderId, full ? undefined : amountOre);
    setPending(false);
    setOpen(false);
    if (res.ok) { toast.success(res.message ?? 'Återbetald.'); router.refresh(); }
    else toast.error(res.error ?? 'Återbetalning misslyckades.');
  }

  return (
    <div className={compact ? '' : 'space-y-2'}>
      <div className="flex items-center gap-2">
        {!compact && <input type="number" value={amountKr} onChange={(e) => setAmountKr(e.target.value)} className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm" />}
        <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>Återbetala{!compact && ' (kr)'}</Button>
      </div>
      <ConfirmDialog
        open={open}
        title={full ? 'Återbetala hela beloppet?' : `Återbetala ${amountKr} kr?`}
        description="Detta går inte att ångra. Beloppet återbetalas via samma betalningsmetod."
        confirmLabel="Återbetala"
        destructive
        pending={pending}
        onConfirm={doRefund}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
