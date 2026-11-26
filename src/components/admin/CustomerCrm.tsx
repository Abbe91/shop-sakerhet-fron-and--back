'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  StickyNote, Phone, Mail, CalendarClock, Users, Package, MessageSquare,
  Trash2, Loader2, Send, Plus, type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { logInteraction, deleteInteraction, sendCustomerEmail } from '@/lib/admin/crmActions';
import type { TimelineEntry } from '@/lib/admin/crm';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

const INTERACTION_ICON: Record<string, LucideIcon> = { note: StickyNote, call: Phone, email: Mail, meeting: Users, follow_up: CalendarClock };
const TILE: Record<string, string> = { blue: 'bg-sky-500/15 text-sky-300', green: 'bg-emerald-500/15 text-emerald-300', purple: 'bg-violet-500/15 text-violet-300', amber: 'bg-amber-500/15 text-amber-300' };

function entryVisual(e: TimelineEntry): { Icon: LucideIcon; color: string } {
  if (e.kind === 'order') return { Icon: Package, color: 'blue' };
  if (e.kind === 'quote') return { Icon: MessageSquare, color: 'amber' };
  if (e.kind === 'email') return { Icon: Mail, color: e.subtype === 'sent' ? 'green' : 'amber' };
  return { Icon: INTERACTION_ICON[e.subtype] ?? StickyNote, color: 'purple' };
}

export default function CustomerCrm({ customerId, entries }: { customerId: string; entries: TimelineEntry[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<'log' | 'email' | null>(null);

  // Log form
  const [type, setType] = useState<'note' | 'call' | 'meeting' | 'follow_up'>('note');
  const [body, setBody] = useState('');
  const [followUp, setFollowUp] = useState('');
  // Email form
  const [subject, setSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitLog() {
    setBusy(true);
    const res = await logInteraction({ customerId, type, body, followUpAt: type === 'follow_up' ? (followUp || null) : null });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Loggad.'); setBody(''); setFollowUp(''); setMode(null); router.refresh(); }
    else toast.error(res.error);
  }

  async function submitEmail() {
    setBusy(true);
    const res = await sendCustomerEmail({ customerId, subject, body: emailBody });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Skickad.'); setSubject(''); setEmailBody(''); setMode(null); router.refresh(); }
    else toast.error(res.error);
  }

  async function del(id: string) {
    const res = await deleteInteraction(id, customerId);
    if (res.ok) { toast.success('Borttagen.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <Button variant={mode === 'log' ? 'default' : 'outline'} size="sm" onClick={() => setMode(mode === 'log' ? null : 'log')}><Plus className="w-4 h-4" /> Logga aktivitet</Button>
        <Button variant={mode === 'email' ? 'default' : 'outline'} size="sm" onClick={() => setMode(mode === 'email' ? null : 'email')}><Mail className="w-4 h-4" /> Skicka e-post</Button>
      </div>

      {mode === 'log' && (
        <div className="rounded-xl border border-border bg-background/50 p-4 mb-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {([['note', 'Anteckning'], ['call', 'Samtal'], ['meeting', 'Möte'], ['follow_up', 'Uppföljning']] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setType(v)} className={`rounded-full border px-3 py-1 text-xs ${type === v ? 'border-primary/40 bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>{l}</button>
            ))}
          </div>
          <textarea rows={3} className={field} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Vad hände?" />
          {type === 'follow_up' && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">Påminnelse <input type="date" className={`${field} max-w-[180px]`} value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></label>
          )}
          <div className="flex justify-end"><Button size="sm" onClick={submitLog} disabled={busy || !body.trim()}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Spara'}</Button></div>
        </div>
      )}

      {mode === 'email' && (
        <div className="rounded-xl border border-border bg-background/50 p-4 mb-4 space-y-3">
          <input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ämne" />
          <textarea rows={4} className={field} value={emailBody} onChange={(e) => setEmailBody(e.target.value)} placeholder="Meddelande till kunden…" />
          <div className="flex justify-end"><Button size="sm" onClick={submitEmail} disabled={busy || !subject.trim() || !emailBody.trim()}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Skicka</>}</Button></div>
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen historik än.</p>
      ) : (
        <ul className="space-y-1">
          {entries.map((e, i) => {
            const { Icon, color } = entryVisual(e);
            return (
              <li key={i} className="group flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-secondary/40">
                <span className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${TILE[color]}`}><Icon className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-foreground">{e.title}</div>
                  {e.subtitle && <div className="text-xs text-muted-foreground whitespace-pre-wrap break-words">{e.subtitle}</div>}
                  {e.followUpAt && <div className="text-[11px] text-primary mt-0.5">Uppföljning {new Date(e.followUpAt).toLocaleDateString('sv-SE')}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">{new Date(e.at).toLocaleDateString('sv-SE')}</span>
                  {e.interactionId && (
                    <button type="button" onClick={() => del(e.interactionId!)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
