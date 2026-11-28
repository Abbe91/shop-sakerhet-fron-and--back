'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { createCampaign } from '@/lib/admin/campaignActions';

export default function NewCampaignButton({ templates }: { templates: { key: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function create(templateKey?: string) {
    setBusy(true);
    const res = await createCampaign({ templateKey });
    setBusy(false);
    setOpen(false);
    if (res.ok && res.id) { toast.success('Kampanj skapad.'); router.push(`/admin/kampanjer/${res.id}`); }
    else if (!res.ok) toast.error(res.error);
  }

  return (
    <div className="relative">
      <Button size="sm" onClick={() => setOpen((o) => !o)} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Ny kampanj</Button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 rounded-xl border border-border bg-popover shadow-admin p-2 z-40">
          <button type="button" onClick={() => create()} className="block w-full text-left rounded-lg px-3 py-2 text-sm text-foreground hover:bg-secondary">Tom kampanj</button>
          <div className="border-t border-border my-1" />
          <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">Från mall</div>
          {templates.map((t) => (
            <button key={t.key} type="button" onClick={() => create(t.key)} className="block w-full text-left rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-secondary hover:text-foreground">{t.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
