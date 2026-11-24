import 'server-only';

/**
 * Canonical shop URL for email links and server-side metadata.
 * Never derived from the Supabase URL.
 *
 * Resolution order:
 *   1. SITE_URL env var (set in Netlify to https://shop.sakerhetab.se)
 *   2. URL env var (set automatically by Netlify for every deploy)
 *   3. Origin from the current request (API route fallback)
 *   4. http://localhost:3000 (local dev fallback)
 */
export function getSiteUrl(request?: Request): string {
  if (process.env.SITE_URL) return stripTrailingSlash(process.env.SITE_URL);
  if (process.env.URL) return stripTrailingSlash(process.env.URL);
  if (request) {
    const { protocol, host } = new URL(request.url);
    return `${protocol}//${host}`;
  }
  return 'http://localhost:3000';
}

function stripTrailingSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}
