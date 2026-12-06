'use client';

import { useEffect, useId, useRef } from 'react';
import { copy } from '@/lib/copy';

/** A modal <dialog> that asks before deleting (PC3). Focus starts on Keep it, Esc closes,
 *  and Keep it returns focus to the button that opened it. After confirming, the caller
 *  decides where focus goes. Mount it to open it. */
export default function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const settled = useRef(false);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!openerRef.current) openerRef.current = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    keepRef.current?.focus();
  }, []);

  function cancel() {
    if (settled.current) return;
    settled.current = true;
    if (dialogRef.current?.open) dialogRef.current.close();
    openerRef.current?.focus();
    onCancel();
  }

  function confirm() {
    settled.current = true;
    dialogRef.current?.close();
    onConfirm();
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onClose={cancel}
    >
      <h2 id={titleId} className="text-2xl font-bold">
        {title}
      </h2>
      <p id={bodyId} className="mt-3">
        {body}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        <button type="button" className="btn btn-strong" onClick={confirm}>
          {confirmLabel}
        </button>
        <button type="button" ref={keepRef} className="btn-text" onClick={cancel}>
          {copy.keepIt}
        </button>
      </div>
    </dialog>
  );
}
