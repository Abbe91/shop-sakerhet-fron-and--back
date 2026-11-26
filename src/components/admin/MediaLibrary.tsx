'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Loader2, Upload, Trash2, Copy, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/admin/ui/ConfirmDialog';
import { uploadMedia, updateMediaAlt, deleteMedia } from '@/lib/admin/mediaActions';
import type { MediaItem } from '@/lib/admin/media';

function kb(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

function MediaCard({ m }: { m: MediaItem }) {
  const router = useRouter();
  const [alt, setAlt] = useState(m.altText);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const isImage = m.mimeType.startsWith('image/');

  async function saveAlt() {
    if (alt === m.altText) return;
    const res = await updateMediaAlt(m.id, alt);
    if (res.ok) { toast.success('Alt-text sparad.'); router.refresh(); }
    else toast.error(res.error);
  }

  async function remove() {
    setBusy(true);
    const res = await deleteMedia(m.id);
    setBusy(false);
    setConfirm(false);
    if (res.ok) { toast.success('Borttagen.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-admin">
      <div className="aspect-video bg-background flex items-center justify-center overflow-hidden">
        {isImage
          ? <Image src={m.url} alt={m.altText || m.filename} width={400} height={225} className="h-full w-full object-contain" unoptimized />
          : <FileText className="h-10 w-10 text-muted-foreground" />}
      </div>
      <div className="p-3 space-y-2">
        <div className="text-xs text-foreground truncate" title={m.filename}>{m.filename}</div>
        <div className="text-[11px] text-muted-foreground">{kb(m.sizeBytes)} · {m.mimeType.split('/')[1] ?? m.mimeType}</div>
        <input
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          onBlur={saveAlt}
          placeholder="Alt-text"
          className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => { navigator.clipboard?.writeText(m.url); toast.success('URL kopierad.'); }} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><Copy className="w-3.5 h-3.5" /> Kopiera URL</button>
          <button type="button" onClick={() => setConfirm(true)} className="text-destructive hover:opacity-80"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Ta bort filen?"
        description="Filen tas bort permanent från mediabiblioteket. Länkar som pekar på den slutar fungera."
        confirmLabel="Ta bort"
        destructive
        pending={busy}
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
    </div>
  );
}

export default function MediaLibrary({ items }: { items: MediaItem[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    const res = await uploadMedia(fd);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
    if (res.ok) { toast.success(res.message ?? 'Uppladdad.'); router.refresh(); }
    else toast.error(res.error);
  }

  return (
    <div>
      <div className="mb-4">
        <input ref={inputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={onPick} />
        <Button onClick={() => inputRef.current?.click()} disabled={uploading}>
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Ladda upp
        </Button>
        <span className="ml-3 text-xs text-muted-foreground">Bild eller PDF, max 10 MB.</span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">Inga filer än. Ladda upp din första bild.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((m) => <MediaCard key={m.id} m={m} />)}
        </div>
      )}
    </div>
  );
}
