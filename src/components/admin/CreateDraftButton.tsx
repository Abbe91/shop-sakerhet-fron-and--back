'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Megaphone } from 'lucide-react';
import { toast } from 'sonner';
import { createDraftFromOccasion } from '@/lib/admin/occasionActions';

export default function CreateDraftButton({ occasionKey, label = 'Skapa kampanj', className }: { occasionKey: string; label?: string; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const res = await createDraftFromOccasion(occasionKey);
    setBusy(false);
    if (res.ok && res.id) { toast.success('Utkast skapat.'); router.push(`/admin/kampanjer/${res.id}`); }
    else if (!res.ok) toast.error(res.error);
  }
  return (
    <button type="button" onClick={go} disabled={busy} className={className ?? 'inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60'}>
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Megaphone className="w-3.5 h-3.5" />} {label}
    </button>
  );
}
