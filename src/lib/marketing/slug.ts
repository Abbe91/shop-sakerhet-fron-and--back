/** Stable UTM/attribution slug for a campaign (shared by the renderer and attribution). */
export function campaignSlug(name: string, fallback = ''): string {
  return (name || fallback).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;
}
