'use client';

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await createClient().auth.signOut();
    router.push('/');
    router.refresh();
  }
  return (
    <button onClick={signOut} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-white transition-colors">
      <LogOut className="w-4 h-4" /> Logga ut
    </button>
  );
}
