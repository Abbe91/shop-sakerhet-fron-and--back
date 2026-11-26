'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { changeOrderStatus } from '@/lib/admin/actions';

/** Advance an order one step in the production pipeline (state-machine enforced server-side). */
export default function AdvanceStatusButton({ orderId, to, label }: { orderId: string; to: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    const res = await changeOrderStatus(orderId, to);
    setBusy(false);
    if (res.ok) { toast.success(`Flyttad: ${label}`); router.refresh(); }
    else toast.error(res.error ?? 'Kunde inte flytta.');
  }

  return (
    <button onClick={go} disabled={busy} className="inline-flex items-center gap-1 text-xs text-primary hover:underline disabled:opacity-50">
      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowRight className="w-3 h-3" />} {label}
    </button>
  );
}
