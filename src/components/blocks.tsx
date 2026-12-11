'use client';

/** Pieces shared by the lesson, exercise, diagnostic and interview screens. */
import { useState, type ReactNode } from 'react';
import type { Table } from '../content/types';
import { formatSql } from './formatSql';
import { Icon } from './icons';
import Modal from './Modal';
import SqlCode from './SqlCode';
import { card, muted, quiet } from './ui';

/** SQL that is only read: formatted, highlighted and, where useful, copyable. */
export function SqlBlock({ sql, copy, className = '' }: { sql: string; copy?: boolean; className?: string }) {
  const [copied, setCopied] = useState<'' | 'Copied' | 'Could not copy'>('');
  return (
    <div className={`min-w-0 overflow-hidden rounded-md border border-line bg-low ${className}`}>
      <SqlCode sql={formatSql(sql)} className="whitespace-pre-wrap break-words px-3 py-2.5" />
      {copy && (
        <div className="flex items-center justify-end gap-2 border-t border-line px-1">
          <span role="status" className={`text-xs ${muted}`}>
            {copied}
          </span>
          <button
            type="button"
            className={quiet}
            onClick={() =>
              void (navigator.clipboard?.writeText(sql) ?? Promise.reject()).then(
                () => setCopied('Copied'),
                () => setCopied('Could not copy'),
              )
            }
          >
            Copy
          </button>
        </div>
      )}
    </div>
  );
}

/** Tables and their columns, readable without opening anything. */
export function Schema({ tables }: { tables: Table[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
      {tables.map((t) => (
        <div key={t.name} className="overflow-hidden rounded-md border border-line">
          <p className="flex items-center gap-1.5 border-b border-line bg-low px-2.5 py-1 font-mono text-xs font-semibold">
            <Icon name="table" size={13} className="text-brand" />
            {t.name}
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-0.5 px-2.5 py-1.5 font-mono text-xs">
            {t.columns.map((c) => (
              <li key={c.name} className="whitespace-nowrap">
                {c.name}{' '}
                <span className={`text-[11px] ${muted}`}>
                  {c.type}
                  {c.primaryKey ? ' PK' : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Lettered answers. The real radio covers each row; the letter is only for the eye. */
export function Options({
  name,
  items,
  chosen,
  onChoose,
}: {
  name: string;
  /** In display order, each with the value it stands for. */
  items: { value: number; content: ReactNode }[];
  chosen: number | null;
  onChoose: (value: number) => void;
}) {
  return items.map(({ value, content }, i) => (
    <label
      key={value}
      className={`relative flex min-h-11 items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${chosen === value ? 'border-brand bg-low ring-1 ring-brand' : 'border-line hover:border-brand hover:bg-low'}`}
    >
      <input type="radio" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" name={name} checked={chosen === value} onChange={() => onChoose(value)} />
      <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${chosen === value ? 'bg-brand text-on-brand' : 'bg-mid text-soft'}`}>
        {String.fromCharCode(65 + i)}
      </span>
      <span className="min-w-0 flex-1 break-words">{content}</span>
    </label>
  ));
}

/** On narrow screens a workspace shows one pane at a time. */
export function PaneTabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: (readonly [T, string])[]; value: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-line bg-paper lg:hidden">
      {tabs.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`pane-tab-${id}`}
          aria-selected={value === id}
          aria-controls={`pane-${id}`}
          className={`min-h-11 flex-1 border-b-2 px-2 text-sm font-medium ${value === id ? 'border-brand bg-low font-bold text-brand' : 'border-transparent text-soft'}`}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** The title strip of a workspace panel. */
export function PanelBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-line bg-low px-3 py-1.5">
      <h2 className="text-sm font-bold">{title}</h2>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Mark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#b45309" />
      <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="7" width="10" height="7" rx="1.5" />
        <rect x="16" y="18" width="10" height="7" rx="1.5" />
        <path d="M16 10.5h5V18" />
      </g>
    </svg>
  );
}

/** A screen that says one thing: a locked tab, a missing page, an error. */
export function StateCard({ title, alert, children, actions }: { title: string; alert?: boolean; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div role={alert ? 'alert' : undefined} className={`${card} mx-auto my-10 w-[min(32rem,calc(100%-2rem))] space-y-4 border-t-4 border-t-brand px-6 py-8 text-center`}>
      <Mark className="mx-auto h-12 w-12" />
      <h1 className="font-heading text-2xl font-bold tracking-tight">{title}</h1>
      {children && <div className={`space-y-2 text-sm ${muted}`}>{children}</div>}
      {actions && <div className="flex flex-wrap justify-center gap-2 pt-1">{actions}</div>}
    </div>
  );
}

/** A short wait, said plainly. */
export function Waiting({ children }: { children: ReactNode }) {
  return (
    <div className={`flex flex-col items-center gap-3 px-6 py-16 text-center text-sm ${muted}`}>
      <Mark className="h-10 w-10" />
      <p>{children}</p>
    </div>
  );
}

/** A question that must be answered before something happens. Escape means no. */
export function Confirm({ label, title, onClose, actions, children }: { label: string; title: string; onClose: () => void; actions: ReactNode; children: ReactNode }) {
  return (
    <Modal alert label={label} title={title} onClose={onClose}>
      <div className="space-y-2 p-4 text-sm leading-6">{children}</div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-low px-4 py-3">{actions}</div>
    </Modal>
  );
}
