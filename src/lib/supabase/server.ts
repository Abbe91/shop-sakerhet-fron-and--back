import 'server-only';

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Server Supabase client that reads the user's session from cookies.
// Use in server components, server actions, and route handlers.
// In server components, cookie writes silently fail — middleware refreshes the session.
export function createServerSupabase() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Disable Next's default fetch cache so reads reflect the latest DB state.
      global: { fetch: (input: string | URL | Request, init?: RequestInit) => fetch(input, { ...init, cache: 'no-store' }) },
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Server component context — read-only; middleware handles refresh.
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: '', ...options });
          } catch {
            // Server component context — read-only; middleware handles refresh.
          }
        },
      },
    },
  );
}
