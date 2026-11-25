'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setPending(false);
      setError('Fel e-post eller lösenord.');
      return;
    }
    router.push('/admin');
    router.refresh();
  }

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-6 text-white"><ShieldCheck className="w-6 h-6 text-primary" /> <span className="font-black text-lg">Säkerhetab Admin</span></div>
        <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-border bg-card p-6">
          <label className="block"><span className="text-xs text-muted-foreground">E-post</span>
            <input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="block"><span className="text-xs text-muted-foreground">Lösenord</span>
            <input type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Logga in
          </Button>
        </form>
      </div>
    </div>
  );
}
