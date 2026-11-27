'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { resubscribeAction } from '@/lib/marketing/newsletterActions';

export default function ResubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  async function go() {
    setState('busy');
    const res = await resubscribeAction(token);
    setState(res.ok ? 'done' : 'idle');
  }
  if (state === 'done') return <p className="mt-4 text-sm text-green-400">Du prenumererar igen. Tack!</p>;
  return (
    <button onClick={go} disabled={state === 'busy'} className="mt-4 inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm text-gray-200 hover:bg-white/5 disabled:opacity-60">
      {state === 'busy' ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Ångra – prenumerera igen
    </button>
  );
}
