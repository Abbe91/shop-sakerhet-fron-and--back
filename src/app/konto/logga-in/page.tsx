'use client';

import { useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setPending(false);
    if (error) setError('Kunde inte skicka inloggningslänk. Försök igen.');
    else setSent(true);
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl font-black text-white mb-3">Logga in</h1>
      <p className="text-muted-foreground mb-8">
        Ange din e-post så skickar vi en inloggningslänk. Du behöver inget lösenord.
      </p>

      {sent ? (
        <div className="rounded-lg border border-primary/30 bg-primary/10 p-6 text-sm text-gray-200">
          <Mail className="w-6 h-6 text-primary mb-2" />
          Vi har skickat en inloggningslänk till <span className="text-white">{email}</span>. Öppna den på den
          här enheten för att logga in.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs text-muted-foreground">E-post</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? (<><Loader2 className="w-4 h-4 animate-spin" /> Skickar …</>) : 'Skicka inloggningslänk'}
          </Button>
        </form>
      )}
    </div>
  );
}
