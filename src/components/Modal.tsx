'use client';

import { useEffect, useRef } from 'react';
import { Icon } from './icons';
import { quiet } from './ui';

/** A native modal dialog: it holds focus, closes on Escape and returns focus afterwards. */
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-line bg-paper p-0 text-ink shadow-lift backdrop:bg-black/50"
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
