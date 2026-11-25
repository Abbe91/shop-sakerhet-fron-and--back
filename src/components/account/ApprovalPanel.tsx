'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Check, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { approveMyOrder, requestChangesMyOrder } from '@/lib/account/actions';

export default function ApprovalPanel({
  orderNumber,
  signedUrl,
}: {
  orderNumber: string;
  signedUrl: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'changes'>('idle');
  const [comment, setComment] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    setPending(true);
    setError(null);
    const res = await approveMyOrder(orderNumber);
    setPending(false);
    if (res.ok) router.refresh();
    else setError(res.error);
  }

  async function requestChanges() {
    setPending(true);
    setError(null);
    const res = await requestChangesMyOrder(orderNumber, comment);
    setPending(false);
    if (res.ok) router.refresh();
    else setError(res.error);
  }

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-5">
      <h3 className="font-bold text-white mb-2">Godkänn ritning</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Granska produktionsritningen. När du godkänt startar vi tillverkningen efter betalning.
      </p>

      {signedUrl && (
        <a href={signedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary hover:underline mb-4">
          <FileText className="w-4 h-4" /> Visa ritning (PDF)
        </a>
      )}

      {error && <p className="text-sm text-destructive mb-3">{error}</p>}

      {mode === 'idle' ? (
        <div className="flex flex-wrap gap-3">
          <Button onClick={approve} disabled={pending}>
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Godkänn ritningen
          </Button>
          <Button variant="outline" onClick={() => setMode('changes')} disabled={pending}>Begär ändringar</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Beskriv vilka ändringar du önskar"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex gap-3">
            <Button onClick={requestChanges} disabled={pending || !comment.trim()}>
              {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Skicka begäran
            </Button>
            <Button variant="ghost" onClick={() => setMode('idle')} disabled={pending}>Avbryt</Button>
          </div>
        </div>
      )}
    </div>
  );
}
