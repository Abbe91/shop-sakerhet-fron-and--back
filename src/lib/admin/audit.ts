import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { AdminUser } from './auth';

/** Append an entry to the audit log (who changed what, when). Best-effort. */
export async function logAudit(
  admin: Pick<AdminUser, 'id' | 'email'>,
  action: string,
  entity: string,
  entityId: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('audit_log').insert({
      actor: { kind: 'admin', id: admin.id, email: admin.email },
      action,
      entity,
      entity_id: entityId,
      data: data ?? null,
    });
  } catch {
    /* audit failure must not break the action */
  }
}
