'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { setMyMarketingConsent } from '@/lib/account/actions';

export default function NewsletterToggle({ subscribed }: { subscribed: boolean }) {
  const [on, setOn] = useState(subscribed);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !on;
    setBusy(true);
    const res = await setMyMarketingConsent(next);
    setBusy(false);
    if (res.ok) setOn(next);
  }

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <h2 className="font-bold text-white mb-1">Nyhetsbrev</h2>
      <p className="text-sm text-muted-foreground mb-3">Få erbjudanden och nyheter från Säkerhetab via e-post. Du kan avregistrera dig när som helst.</p>
      <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
        <input type="checkbox" checked={on} onChange={toggle} disabled={busy} className="h-4 w-4 accent-primary" />
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : on ? 'Prenumererar' : 'Prenumererar inte'}
      </label>
    </div>
  );
}
