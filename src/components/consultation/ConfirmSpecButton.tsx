'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmConsultationSpec } from '@/lib/consultations/actions';

export default function ConfirmSpecButton({ token }: { token: string }) {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onConfirm() {
    setPending(true);
    setError(null);
    const res = await confirmConsultationSpec(token);
    setPending(false);
    if (res.ok) {
      setDone(true);
      router.refresh();
    } else {
      setError(res.error ?? 'Kunde inte bekräfta.');
    }
  }

  if (done) {
    return (
      <p className="flex items-center gap-2 text-sm text-white"><Check className="w-4 h-4 text-primary" /> Tack! Din specifikation är bekräftad.</p>
    );
  }

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-2 text-sm text-gray-300">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" />
        <span>Jag har kontrollerat måtten och godkänner att gallret tillverkas enligt specifikationen ovan. Jag förstår att måttbeställda galler inte omfattas av ångerrätten.</span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={onConfirm} disabled={!agreed || pending}>
        {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Bekräfta specifikationen
      </Button>
    </div>
  );
}
