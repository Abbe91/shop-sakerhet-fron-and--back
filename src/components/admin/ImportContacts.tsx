'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { importSubscribers } from '@/lib/admin/importActions';

const field = 'rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

export default function ImportContacts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    const res = await importSubscribers(fd);
    setBusy(false);
    if (res.ok) {
      toast.success(`Import klar: ${res.imported} nya, ${res.updated} uppdaterade, ${res.skipped} hoppade, ${res.invalid} ogiltiga.`);
      formRef.current?.reset();
      setOpen(false);
      router.refresh();
    } else toast.error(res.error);
  }

  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Upload className="w-4 h-4" /> Importera CSV</Button>;

  return (
    <form ref={formRef} onSubmit={submit} className="rounded-xl border border-border bg-card p-4 shadow-admin space-y-3 mb-4">
      <h3 className="font-bold text-foreground">Importera kontakter (CSV)</h3>
      <p className="text-xs text-muted-foreground">Format: rubrikrad med minst <code>email</code> (valfritt även namn, ort, postnr, taggar). Avregistrerade/spärrade adresser hoppas alltid över.</p>
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" name="file" accept=".csv,text/csv" required className="text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:text-foreground" />
        <label className="text-sm text-muted-foreground">Samtyckeskälla
          <select name="source" defaultValue="import" className={`${field} ml-2`}>
            <option value="import">Import</option><option value="manual">Manuell</option><option value="checkout">Kassa</option><option value="consultation">Rådgivning</option>
          </select>
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm text-gray-200">
        <input type="checkbox" name="confirm" required className="mt-1 accent-primary" />
        <span>Jag intygar att jag har giltigt samtycke (GDPR/marknadsföringslagen) för att skicka marknadsföring till dessa kontakter.</span>
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Avbryt</Button>
        <Button type="submit" size="sm" disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Importera'}</Button>
      </div>
    </form>
  );
}
