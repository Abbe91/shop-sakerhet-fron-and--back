import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface MediaItem {
  id: string;
  path: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  url: string;
  createdAt: string;
}

/** List media-library assets (public `media` bucket) with their public URLs. */
export async function listMedia(): Promise<MediaItem[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('media')
    .select('id, bucket, path, filename, mime_type, size_bytes, alt_text, created_at')
    .order('created_at', { ascending: false })
    .limit(500);
  return ((data ?? []) as { id: string; bucket: string; path: string; filename: string; mime_type: string; size_bytes: number; alt_text: string; created_at: string }[]).map((m) => ({
    id: m.id,
    path: m.path,
    filename: m.filename,
    mimeType: m.mime_type,
    sizeBytes: m.size_bytes,
    altText: m.alt_text,
    url: supabaseAdmin!.storage.from(m.bucket || 'media').getPublicUrl(m.path).data.publicUrl,
    createdAt: m.created_at,
  }));
}
