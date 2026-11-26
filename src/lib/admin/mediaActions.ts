'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { repairMojibake } from '@/lib/utf8';

type Result = { ok: true; message?: string } | { ok: false; error: string };

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf'];
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

function slugify(name: string): string {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'fil';
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, '') : '';
  return `${base}${ext}`;
}

/** Upload an image/PDF to the public media bucket and record it. Owner/admin only. */
export async function uploadMedia(formData: FormData): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Ingen fil vald.' };
  if (!ALLOWED.includes(file.type)) return { ok: false, error: 'Filtypen stöds inte (bild eller PDF).' };
  if (file.size > MAX_BYTES) return { ok: false, error: 'Filen är för stor (max 10 MB).' };

  // Next's multipart parser can hand us the filename as UTF-8-decoded-as-Latin-1; repair it.
  const filename = repairMojibake(file.name).slice(0, 160);
  const path = `uploads/${Date.now()}-${slugify(filename)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: upErr } = await supabaseAdmin!.storage.from('media').upload(path, bytes, { contentType: file.type, upsert: false });
  if (upErr) return { ok: false, error: 'Uppladdningen misslyckades.' };

  await supabaseAdmin!.from('media').insert({
    bucket: 'media', path, filename, mime_type: file.type, size_bytes: file.size, created_by: admin.id,
  });
  await logAudit(admin, 'media.upload', 'media', path, { filename, size: file.size });
  revalidatePath('/admin/content');
  return { ok: true, message: 'Uppladdad.' };
}

export async function updateMediaAlt(id: string, alt: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('media').update({ alt_text: alt.slice(0, 300) }).eq('id', id);
  await logAudit(admin, 'media.update_alt', 'media', id);
  revalidatePath('/admin/content');
  return { ok: true, message: 'Sparad.' };
}

export async function deleteMedia(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('media').select('bucket, path').eq('id', id).maybeSingle();
  const m = data as { bucket: string; path: string } | null;
  if (m) await supabaseAdmin!.storage.from(m.bucket || 'media').remove([m.path]);
  await supabaseAdmin!.from('media').delete().eq('id', id);
  await logAudit(admin, 'media.delete', 'media', id);
  revalidatePath('/admin/content');
  return { ok: true, message: 'Borttagen.' };
}
