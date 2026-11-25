import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Upload an optional consultation photo to the private bucket. Returns the storage path. */
export async function POST(request: Request) {
  const ip = (request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown').trim();
  if (!(await checkRateLimit(`upload:${ip}`, 20, 3600))) {
    return NextResponse.json({ error: 'För många uppladdningar.' }, { status: 429 });
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Otillgänglig' }, { status: 503 });

  let file: File | null = null;
  try {
    const form = await request.formData();
    const f = form.get('file');
    if (f instanceof File) file = f;
  } catch {
    return NextResponse.json({ error: 'Ogiltig förfrågan' }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: 'Ingen fil' }, { status: 400 });

  const ext = ALLOWED[file.type];
  if (!ext) return NextResponse.json({ error: 'Endast JPEG, PNG eller WebP tillåts.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Filen är för stor (max 5 MB).' }, { status: 400 });

  const path = `consult/${randomUUID()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await supabaseAdmin.storage
    .from('consultation-uploads')
    .upload(path, bytes, { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: 'Uppladdning misslyckades' }, { status: 500 });

  return NextResponse.json({ path });
}
