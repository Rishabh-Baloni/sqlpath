'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { sessions } from '../learning/interview';
import { situation } from '../learning/recommend';
import { Icon, type IconName } from './icons';
import InterviewKeeper from './InterviewKeeper';
import { useEngine, useProgress, useNow } from './providers';
import { useTheme } from './theme';
import { button, link, muted } from './ui';

interface Item {
  href: string;
  label: string;
  icon: IconName;
  also?: string[];
}

/** The navigation rail, in the order it is shown. A group may carry a small caption. */
const NAV: { caption?: string; items: Item[] }[] = [
  {
    items: [
      { href: '/', label: 'Home', icon: 'home', also: ['/diagnostic/'] },
      { href: '/learn/', label: 'Learn', icon: 'route' },
    ],
  },
  {
    caption: 'Practice',
    items: [
      { href: '/practice/', label: 'Exercises', icon: 'code', also: ['/exercise/'] },
      { href: '/patterns/', label: 'Patterns', icon: 'patterns' },
      { href: '/theory/', label: 'Theory', icon: 'book' },
      { href: '/playground/', label: 'Playground', icon: 'terminal' },
    ],
  },
  { items: [{ href: '/interview/', label: 'Interview', icon: 'timer' }] },
  {
    caption: 'Progress',
    items: [
      { href: '/progress/', label: 'Overview', icon: 'chart' },
      { href: '/revision/', label: 'Revision', icon: 'history' },
      { href: '/notebook/', label: 'Mistakes', icon: 'mistakes' },
    ],
  },
];
const SETTINGS: Item = { href: '/settings/', label: 'Settings', icon: 'settings', also: ['/preferences/'] };

/** Pages that use the whole width for split panes. */
const WIDE = ['/exercise/', '/playground/'];

const row = 'flex min-h-11 items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors duration-100 lg:min-h-8';

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { engine, retry } = useEngine();
  const { loaded, warning, events } = useProgress();
  const now = useNow();
  const { dark, set } = useTheme();
  // The drawer belongs to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const drawer = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  // Only the number of reviews due is shown in the navigation; the pages explain the rest.
  const due = useMemo(() => (loaded ? situation(CONTENT, events, now).revisions.filter((r) => r.activity).length : 0), [loaded, events, now]);
  // While an interview runs, its page gets the whole window and no navigation.
  const focused = loaded && path.startsWith('/interview') && sessions(events).some((s) => !s.end);
  const wide = WIDE.some((p) => path.startsWith(p));

  useEffect(() => {
    if (!open) return;
    drawer.current?.querySelector('a')?.focus();
    const button = opener.current;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      button?.focus();
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);

  const entry = (item: Item) => {
    const active = [item.href, ...(item.also ?? [])].some((href) => (href === '/' ? path === '/' : `${path}/`.startsWith(href)));
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? 'page' : undefined}
          onClick={() => setOpenOn(null)}
          className={`${row} ${active ? 'bg-high text-ink [&>svg]:text-brand' : 'text-soft hover:bg-mid hover:text-ink'}`}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
          {item.href === '/revision/' && due > 0 && (
            <span className="ml-auto rounded-sm bg-warn px-1.5 font-mono text-[11px] text-paper tabular" data-testid="due-badge">
              {due}
            </span>
          )}
        </Link>
      </li>
    );
  };

  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const square = 'flex h-11 w-11 items-center justify-center rounded-md border border-line bg-paper text-ink hover:bg-mid';

  return (
    <div className="flex min-h-screen flex-col" data-focused={focused || undefined}>
      {!focused && (
        <>
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-low px-4 lg:hidden">
            <Brand />
            <button type="button" className={`ml-auto ${square}`} aria-label={themeLabel} onClick={() => set(dark ? 'light' : 'dark')}>
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <button ref={opener} type="button" className={square} aria-label="Open menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpenOn(path)}>
              <Icon name="menu" />
            </button>
          </header>
          {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpenOn(null)} />}
          <aside
            id="menu"
            ref={drawer}
            className={`fixed inset-y-0 left-0 z-50 w-[240px] flex-col overflow-y-auto border-r border-line bg-low px-3 py-4 lg:z-20 lg:flex lg:w-[220px] ${open ? 'flex' : 'hidden'}`}
          >
            <div className="flex items-center justify-between px-2 pb-5 pt-1">
              <Brand />
              <button type="button" className={`${square} lg:hidden`} aria-label="Close menu" onClick={() => setOpenOn(null)}>
                <Icon name="close" />
              </button>
            </div>
            <nav aria-label="Main" className="flex flex-1 flex-col">
              {NAV.map((group, i) => (
                <div key={group.caption ?? i} className="pb-2">
                  {group.caption && <p className="px-2 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide text-soft">{group.caption}</p>}
                  <ul className="space-y-0.5">{group.items.map(entry)}</ul>
                </div>
              ))}
              <ul className="mt-auto space-y-0.5 border-t border-line pt-3">{entry(SETTINGS)}</ul>
            </nav>
            <button type="button" className={`${row} mt-0.5 hidden text-soft hover:bg-mid hover:text-ink lg:flex`} aria-label={themeLabel} onClick={() => set(dark ? 'light' : 'dark')}>
              <Icon name={dark ? 'sun' : 'moon'} />
              {dark ? 'Light theme' : 'Dark theme'}
            </button>
          </aside>
        </>
      )}

      <div className={`flex min-w-0 flex-1 flex-col ${focused ? '' : 'lg:pl-[220px]'}`}>
        {engine.status === 'failed' && (
          <div role="alert" className="flex flex-wrap items-center gap-3 bg-bad-bg px-4 py-2 text-sm text-bad-ink">
            <span>{engine.message}</span>
            <button className={`${button} border-bad`} onClick={retry}>
              Try again
            </button>
          </div>
        )}
        {warning && (
          <p role="alert" className="bg-warn-bg px-4 py-2 text-sm text-warn-ink">
            {warning}{' '}
            <Link className="underline" href="/settings/">
              Download a backup of what is loaded
            </Link>
          </p>
        )}

        <InterviewKeeper />
        <main className="flex-1">{loaded ? children : <p className={`p-6 text-sm ${muted}`}>Loading your progress…</p>}</main>

        {!focused && (
          <footer className={`px-4 text-center text-xs text-soft ${wide ? 'border-t border-line py-3' : 'py-6'}`}>
            Your queries and progress stay in this browser.{' '}
            <a className={link} href="/third-party-licences.txt">
              Third-party licences
            </a>
          </footer>
        )}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-md">
      <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="12" height="9" rx="2" />
        <rect x="17" y="18" width="12" height="9" rx="2" />
        <path d="M15 9.5h8V18" className="stroke-brand" />
      </svg>
      <span className="font-heading text-lg font-bold tracking-tight">SQLPath</span>
    </Link>
  );
}
