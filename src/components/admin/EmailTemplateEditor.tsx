'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Send, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { saveTemplate, sendTestEmail } from '@/lib/admin/emailActions';
import type { EmailTemplateRow } from '@/lib/admin/email';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

function interpolate(tpl: string, data: Record<string, string>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in data ? data[k] : `{{${k}}}`));
}

function TemplateCard({ t }: { t: EmailTemplateRow }) {
  const router = useRouter();
  const [subject, setSubject] = useState(t.subject);
  const [body, setBody] = useState(t.body);
  const [testTo, setTestTo] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  const dirty = subject !== t.subject || body !== t.body;

  async function save() {
    setBusy(true);
    const res = await saveTemplate({ key: t.key, subject, body });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparad.'); router.refresh(); }
    else toast.error(res.error);
  }

  async function test() {
    setTesting(true);
    const res = await sendTestEmail(t.key, testTo);
    setTesting(false);
    if (res.ok) { toast.success(res.message ?? 'Skickat.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-admin">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="font-bold text-foreground">{t.label}</h3>
          <code className="text-[11px] text-muted-foreground">{t.key}{t.updatedAt ? ` · uppdaterad ${new Date(t.updatedAt).toISOString().slice(0, 10)}` : ' · ej sparad'}</code>
        </div>
        <button type="button" onClick={() => setPreview((p) => !p)} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {preview ? 'Redigera' : 'Förhandsgranska'}</button>
      </div>

      {preview ? (
        <div className="rounded-lg border border-border bg-background p-4 text-sm">
          <div className="font-semibold text-foreground mb-2">{interpolate(subject, t.sample) || <span className="text-muted-foreground">(inget ämne)</span>}</div>
          <div className="text-gray-300 whitespace-pre-wrap">{interpolate(body, t.sample) || <span className="text-muted-foreground">(ingen text)</span>}</div>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="block"><span className="text-xs text-muted-foreground">Ämne</span><input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted-foreground">Meddelande</span><textarea rows={5} className={field} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <div className="flex flex-wrap gap-1.5">
            {t.tokens.map((tok) => (
              <button key={tok} type="button" onClick={() => setBody((b) => `${b}{{${tok}}}`)} className="rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[11px] font-mono text-muted-foreground hover:text-foreground">{`{{${tok}}}`}</button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex items-center gap-2">
          <input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="din@epost.se" className={`${field} max-w-[180px] py-1.5`} />
          <Button variant="ghost" size="sm" onClick={test} disabled={testing || !testTo.trim()}>
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Testa</>}
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={save} disabled={busy || !dirty}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara mall'}
        </Button>
      </div>
    </div>
  );
}

export default function EmailTemplateEditor({ templates }: { templates: EmailTemplateRow[] }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {templates.map((t) => <TemplateCard key={t.key} t={t} />)}
    </div>
  );
}
