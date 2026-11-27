'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { importContact } from '@/lib/marketing/consent';

type ImportResult = { ok: true; imported: number; updated: number; skipped: number; invalid: number } | { ok: false; error: string };

/** Minimal CSV parser: handles quotes, "" escapes, and ; or , delimiters. */
function parseCsv(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let field = '', row: string[] = [], inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch === '\r') { /* skip */ }
    else field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADER_MAP: Record<string, string> = {
  email: 'email', 'e-post': 'email', epost: 'email',
  name: 'name', namn: 'name',
  city: 'city', ort: 'city',
  postcode: 'postcode', postnr: 'postcode', postnummer: 'postcode',
  tags: 'tags', taggar: 'tags',
};

const sourceSchema = z.enum(['checkout', 'account', 'consultation', 'footer', 'manual', 'import']);

/** Import contacts from CSV. Requires a consent source + an explicit lawful-consent confirmation. */
export async function importSubscribers(formData: FormData): Promise<ImportResult> {
  const admin = await getAdminUser();
  if (!admin || !canManage(admin.role)) return { ok: false, error: 'Behörighet saknas.' };

  const confirm = formData.get('confirm') === 'on' || formData.get('confirm') === 'true';
  if (!confirm) return { ok: false, error: 'Du måste intyga att du har giltigt samtycke för kontakterna.' };
  const source = sourceSchema.safeParse(formData.get('source'));
  if (!source.success) return { ok: false, error: 'Välj en giltig samtyckeskälla.' };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Ingen fil vald.' };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: 'Filen är för stor (max 5 MB).' };

  const text = await file.text();
  const delim = (text.split('\n')[0] ?? '').includes(';') ? ';' : ',';
  const rows = parseCsv(text, delim);
  if (rows.length === 0) return { ok: false, error: 'Filen är tom.' };

  // Map columns from the header; if no 'email' header, assume first column is the e-mail.
  const header = rows[0].map((h) => HEADER_MAP[h.trim().toLowerCase()] ?? '');
  const hasHeader = header.includes('email');
  const idx = (key: string) => header.indexOf(key);
  const emailCol = hasHeader ? idx('email') : 0;

  let imported = 0, updated = 0, skipped = 0, invalid = 0;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  for (const r of dataRows) {
    const email = (r[emailCol] ?? '').trim();
    if (!z.string().email().safeParse(email).success) { invalid += 1; continue; }
    const name = hasHeader && idx('name') >= 0 ? (r[idx('name')] ?? '').trim() : '';
    const city = hasHeader && idx('city') >= 0 ? (r[idx('city')] ?? '').trim() : '';
    const postcode = hasHeader && idx('postcode') >= 0 ? (r[idx('postcode')] ?? '').trim() : '';
    const tags = hasHeader && idx('tags') >= 0 ? (r[idx('tags')] ?? '').split(/[,|]/).map((t) => t.trim()).filter(Boolean) : [];
    const res = await importContact({ email, name, city, postcode, tags, source: source.data, actor: { kind: 'admin', id: admin.id } });
    if (res === 'imported') imported += 1; else if (res === 'updated') updated += 1; else skipped += 1;
  }

  await logAudit(admin, 'marketing.import', 'marketing_contacts', 'batch', { imported, updated, skipped, invalid, source: source.data });
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, imported, updated, skipped, invalid };
}
