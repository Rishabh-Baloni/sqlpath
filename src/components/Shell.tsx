'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { sessions } from '../learning/interview';
import { situation } from '../learning/recommend';
import { Icon, type IconName } from './icons';
import { Mark, Waiting } from './blocks';
import InterviewKeeper from './InterviewKeeper';
import { useEngine, useProgress, useNow } from './providers';
import { useTheme, type ThemeChoice } from './theme';
import { button, link } from './ui';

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

const row = 'flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors duration-150 lg:min-h-8';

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
          className={`${row} ${active ? 'bg-[#a84a0b] font-semibold text-white shadow-card' : 'text-soft hover:bg-mid hover:text-ink [&>svg]:text-brand'}`}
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
          <header className="rail sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line px-4 lg:hidden">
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
            className={`fixed inset-y-0 left-0 z-50 w-[240px] flex-col overflow-y-auto border-r border-line rail px-3 py-3 lg:z-20 lg:flex lg:w-[220px] ${open ? 'flex' : 'hidden'}`}
          >
            <div className="flex items-center justify-between px-2 pb-3 pt-1">
              <Brand />
              <button type="button" className={`${square} lg:hidden`} aria-label="Close menu" onClick={() => setOpenOn(null)}>
                <Icon name="close" />
              </button>
            </div>
            <nav aria-label="Main" className="flex flex-1 flex-col">
              {NAV.map((group, i) => (
                <div key={group.caption ?? i} className="pb-1">
                  {group.caption && <p className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-soft/80">{group.caption}</p>}
                  <ul>{group.items.map(entry)}</ul>
                </div>
              ))}
              <ul className="mt-auto space-y-0.5 border-t border-line pt-3">{entry(SETTINGS)}</ul>
            </nav>
            <ThemeSwitcher />
          </aside>
        </>
      )}

      <div className={`flex min-w-0 flex-1 flex-col ${focused ? '' : 'lg:pl-[220px]'}`}>
        {engine.status === 'failed' && (
          <div role="alert" className="flex flex-wrap items-center gap-3 bg-bad-bg px-4 py-2 text-sm text-bad-ink">
            <Icon name="alert" size={18} />
            <span className="font-medium">{engine.message}</span>
            <button className={`${button} border-bad`} onClick={retry}>
              Try again
            </button>
          </div>
        )}
        {warning && (
          <p role="alert" className="border-b border-warn bg-warn-bg px-4 py-2 text-sm text-warn-ink">
            <Icon name="alert" size={16} className="mr-2 inline align-text-bottom" />
            {warning}{' '}
            <Link className="underline" href="/settings/">
              Download a backup of what is loaded
            </Link>
          </p>
        )}

        <InterviewKeeper />
        <main className="flex-1">{loaded ? children : <Waiting>Loading your progress…</Waiting>}</main>

        {!focused && (
          <footer className={`px-4 py-2 text-center text-xs text-soft ${wide ? 'border-t border-line' : ''}`}>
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

const THEME_CHOICES: [ThemeChoice, string, IconName][] = [
  ['light', 'Light theme', 'sun'],
  ['dark', 'Dark theme', 'moon'],
  ['system', 'System theme', 'monitor'],
];

/** The saved preference, shared with Settings: both read and write the same store. */
function ThemeSwitcher() {
  const { choice, set } = useTheme();
  return (
    <div role="group" aria-label="Colour theme" className="mt-3 grid shrink-0 grid-cols-3 gap-1 rounded-lg border border-line bg-paper/60 p-1">
      {THEME_CHOICES.map(([value, label, icon]) => (
        <button
          key={value}
          type="button"
          title={value === 'system' ? 'System theme: follows your device' : label}
          aria-label={label}
          aria-pressed={choice === value}
          className={`flex min-h-11 items-center justify-center rounded-md transition-colors duration-150 lg:min-h-8 ${choice === value ? 'bg-[#a84a0b] text-white shadow-card' : 'text-soft hover:bg-high hover:text-ink'}`}
          onClick={() => set(value)}
        >
          <Icon name={icon} size={16} />
        </button>
      ))}
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-md">
      <Mark />
      <span className="font-heading text-xl font-bold tracking-tight">
        SQL<span className="text-brand">Path</span>
      </span>
    </Link>
  );
}
