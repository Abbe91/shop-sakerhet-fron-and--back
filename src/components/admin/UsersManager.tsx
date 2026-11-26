'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, UserPlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import DataTable, { Row } from '@/components/admin/ui/DataTable';
import { createAdminUser, setAdminRole, setAdminActive, deleteAdminUser } from '@/lib/admin/userActions';
import type { AdminUserRow } from '@/lib/admin/users';
import type { AdminRole } from '@/lib/admin/auth';

const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const ROLE_OPTS: { value: AdminRole; label: string }[] = [
  { value: 'owner', label: 'Ägare' }, { value: 'admin', label: 'Administratör' },
  { value: 'production', label: 'Produktion' }, { value: 'support', label: 'Support' },
];
const ROLE_LABEL = Object.fromEntries(ROLE_OPTS.map((r) => [r.value, r.label]));

function CreateForm({ canCreateOwner }: { canCreateOwner: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AdminRole>('support');
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const res = await createAdminUser({ email, password, fullName, role });
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Tillagd.'); setEmail(''); setPassword(''); setFullName(''); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
      <label className="block"><span className="text-xs text-muted-foreground">Namn</span><input className={field} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
      <label className="block"><span className="text-xs text-muted-foreground">E-post</span><input className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="block"><span className="text-xs text-muted-foreground">Lösenord</span><input type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="minst 10 tecken" /></label>
      <label className="block"><span className="text-xs text-muted-foreground">Roll</span>
        <select className={field} value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
          {ROLE_OPTS.filter((r) => r.value !== 'owner' || canCreateOwner).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </label>
      <Button onClick={create} disabled={busy || !email.trim() || password.length < 10}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><UserPlus className="w-4 h-4" /> Lägg till</>}
      </Button>
    </div>
  );
}

function UserRow({ u, isSelf, isOwner }: { u: AdminUserRow; isSelf: boolean; isOwner: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // Only an owner may change the owner role or touch another owner.
  const locked = isSelf || (u.role === 'owner' && !isOwner);

  async function run(fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (res.ok) { toast.success(res.message ?? 'Sparat.'); router.refresh(); }
    else toast.error(res.error ?? 'Fel.');
  }

  return (
    <Row>
      <td className="px-4 py-2.5">
        <div className="text-foreground">{u.fullName || '—'} {isSelf && <span className="ml-1 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">Du</span>}</div>
        <div className="text-xs text-muted-foreground">{u.email}</div>
      </td>
      <td className="px-4 py-2.5">
        <select
          value={u.role}
          disabled={locked || busy}
          onChange={(e) => run(() => setAdminRole(u.id, e.target.value))}
          className={`${field} max-w-[150px] disabled:opacity-60`}
        >
          {ROLE_OPTS.filter((r) => r.value !== 'owner' || isOwner || u.role === 'owner').map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </td>
      <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">{new Date(u.createdAt).toISOString().slice(0, 10)}</td>
      <td className="px-4 py-2.5">
        <button
          type="button"
          disabled={locked || busy}
          onClick={() => run(() => setAdminActive(u.id, !u.isActive))}
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium disabled:opacity-60 ${u.isActive ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-white/10 text-muted-foreground border-white/15'}`}
        >
          {u.isActive ? 'Aktiv' : 'Inaktiv'}
        </button>
      </td>
      <td className="px-4 py-2.5 text-right">
        {!locked && (
          <button type="button" onClick={() => setConfirm(true)} disabled={busy} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
        )}
        <ConfirmDialog
          open={confirm}
          title={`Ta bort ${u.email}?`}
          description="Användarens admin-åtkomst och inloggning tas bort permanent."
          confirmLabel="Ta bort"
          destructive
          pending={busy}
          onConfirm={() => run(() => deleteAdminUser(u.id)).then(() => setConfirm(false))}
          onClose={() => setConfirm(false)}
        />
      </td>
    </Row>
  );
}

export default function UsersManager({ users, currentUserId, currentRole }: { users: AdminUserRow[]; currentUserId: string; currentRole: AdminRole }) {
  const isOwner = currentRole === 'owner';
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-admin">
        <h2 className="font-bold text-foreground mb-3">Lägg till användare</h2>
        <CreateForm canCreateOwner={isOwner} />
        <p className="mt-3 text-xs text-muted-foreground">Nya användare loggar in med e-post + lösenord. Roller: Ägare (allt), Administratör (allt utom ägarhantering), Produktion (endast produktion), Support (läs mest).</p>
      </div>

      <DataTable
        columns={[{ label: 'Användare' }, { label: 'Roll' }, { label: 'Tillagd', className: 'hidden sm:table-cell' }, { label: 'Status' }, { label: '', align: 'right' }]}
        isEmpty={users.length === 0}
        empty="Inga administratörer."
      >
        {users.map((u) => <UserRow key={u.id} u={u} isSelf={u.id === currentUserId} isOwner={isOwner} />)}
      </DataTable>

      <p className="text-xs text-muted-foreground">Roll-etiketter: {ROLE_OPTS.map((r) => r.label).join(' · ')}. {ROLE_LABEL.owner} kan inte degraderas/tas bort om det är den sista aktiva.</p>
    </div>
  );
}
