'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { replayWebhookEvent } from '@/lib/admin/integrationActions';

export default function ReplayWebhookButton({ id, label }: { id: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const res = await replayWebhookEvent(id);
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Kördes om.'); router.refresh(); }
    else toast.error(res.error);
  }
  return (
    <button type="button" onClick={go} disabled={busy} title="Kör om" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}{label ? ` ${label}` : ''}
    </button>
  );
}
