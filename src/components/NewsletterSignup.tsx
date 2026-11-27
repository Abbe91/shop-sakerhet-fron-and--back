'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { subscribeNewsletter } from '@/lib/marketing/newsletterActions';

export default function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await subscribeNewsletter(email);
    setBusy(false);
    if (res.ok) { setMsg({ ok: true, text: res.message ?? 'Tack!' }); setEmail(''); }
    else setMsg({ ok: false, text: res.error ?? 'Något gick fel.' });
  }

  return (
    <div>
      <h3 className="text-sm font-bold text-white mb-2">Nyhetsbrev</h3>
      <p className="text-xs text-gray-400 mb-3">Erbjudanden och nyheter från Säkerhetab. Avregistrera när du vill.</p>
      <form onSubmit={submit} className="flex gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="din@epost.se"
          required
          className="min-w-0 flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="submit" disabled={busy} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Anmäl'}
        </button>
      </form>
      {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-green-400' : 'text-destructive'}`}>{msg.text}</p>}
    </div>
  );
}
