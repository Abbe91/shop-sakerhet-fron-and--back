'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2, Ban, MailMinus } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { setSoftOptin, adminUnsubscribe, suppressContact, setContactTags, deleteContact } from '@/lib/admin/subscriberActions';
import type { SubscriberRow } from '@/lib/admin/subscribers';

export default function SubscriberControls({ c }: { c: SubscriberRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | 'delete' | 'suppress'>(null);
  const [tags, setTags] = useState(c.tags.join(', '));
  const [editTags, setEditTags] = useState(false);

  async function run(fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    setConfirm(null);
    if (res.ok) { toast.success(res.message ?? 'Klart.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      {editTags ? (
        <input
          autoFocus value={tags} onChange={(e) => setTags(e.target.value)}
          onBlur={() => { setEditTags(false); if (tags !== c.tags.join(', ')) run(() => setContactTags(c.id, tags)); }}
          className="w-32 rounded-md border border-input bg-background px-2 py-1 text-xs"
          placeholder="tagg1, tagg2"
        />
      ) : (
        <button type="button" onClick={() => setEditTags(true)} className="text-xs text-muted-foreground hover:text-foreground">Taggar</button>
      )}
      <label className="flex items-center gap-1 text-[11px] text-muted-foreground" title="Mjuk opt-in (off som standard)">
        <input type="checkbox" checked={c.softOptin} disabled={busy} onChange={(e) => run(() => setSoftOptin(c.id, e.target.checked))} className="h-3.5 w-3.5 accent-primary" />
        Mjuk
      </label>
      {c.consentStatus === 'subscribed' && (
        <button type="button" onClick={() => run(() => adminUnsubscribe(c.id))} disabled={busy} className="text-muted-foreground hover:text-amber-400" title="Avregistrera"><MailMinus className="w-4 h-4" /></button>
      )}
      {!c.suppressed && (
        <button type="button" onClick={() => setConfirm('suppress')} disabled={busy} className="text-muted-foreground hover:text-red-400" title="Spärra (bounce/klagomål)"><Ban className="w-4 h-4" /></button>
      )}
      <button type="button" onClick={() => setConfirm('delete')} disabled={busy} className="text-muted-foreground hover:text-destructive" title="Ta bort">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}</button>

      <ConfirmDialog
        open={confirm === 'suppress'}
        title="Spärra kontakten?"
        description="Adressen spärras helt och får aldrig fler utskick (för bounce/klagomål). Detta går att ångra manuellt i databasen."
        confirmLabel="Spärra" destructive pending={busy}
        onConfirm={() => run(() => suppressContact(c.id))} onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Ta bort kontakten?"
        description="Kontakten och dess samtyckeshistorik tas bort permanent."
        confirmLabel="Ta bort" destructive pending={busy}
        onConfirm={() => run(() => deleteContact(c.id))} onClose={() => setConfirm(null)}
      />
    </div>
  );
}
