'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';

/** Accessible confirmation modal for irreversible actions (refund/cancel/delete). */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Bekräfta',
  cancelLabel = 'Avbryt',
  destructive = false,
  pending = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
        <h2 className="font-bold text-white mb-2">{title}</h2>
        {description && <p className="text-sm text-muted-foreground mb-5">{description}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={pending}>{cancelLabel}</Button>
          <Button ref={confirmRef} variant={destructive ? 'destructive' : 'default'} onClick={onConfirm} disabled={pending}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
