'use client';

import { useLayoutEffect, useRef } from 'react';
import { Icon } from './icons';
import { quiet } from './ui';

/** A native modal dialog: it holds focus, closes on Escape and returns focus afterwards. */
export default function Modal({
  title,
  label = title,
  alert,
  onClose,
  children,
}: {
  title: string;
  /** The accessible name, when it differs from the heading. */
  label?: string;
  /** A confirmation: narrower, and announced as one. */
  alert?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // A layout effect, so that closing happens while the dialog is still in the page: only then is focus handed back.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      role={alert ? 'alertdialog' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`m-auto ${alert ? 'w-[min(32rem,calc(100vw-2rem))]' : 'w-[min(44rem,calc(100vw-2rem))]'} overflow-hidden rounded-lg border border-line bg-paper p-0 text-ink shadow-lift backdrop:bg-black/50`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-low py-1.5 pl-4 pr-2">
        <h2 className="font-heading text-base font-bold">{title}</h2>
        <button type="button" className={quiet} onClick={onClose} aria-label="Close">
          <Icon name="close" size={16} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
