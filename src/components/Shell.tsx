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

type Tab = [href: string, label: string];

/** Six destinations. Related pages are tabs inside their destination, not separate entries. */
const NAV: { href: string; label: string; icon: IconName; also?: string[]; tabs?: Tab[] }[] = [
  { href: '/', label: 'Home', icon: 'dashboard', also: ['/diagnostic/'] },
  { href: '/learn/', label: 'Learn', icon: 'route' },
  {
    href: '/practice/',
    label: 'Practice',
    icon: 'code',
    also: ['/exercise/'],
    tabs: [
      ['/practice/', 'Exercises'],
      ['/patterns/', 'Patterns'],
      ['/theory/', 'Theory'],
      ['/playground/', 'Playground'],
    ],
  },
  { href: '/interview/', label: 'Interview', icon: 'timer' },
  {
    href: '/progress/',
    label: 'Progress',
    icon: 'chart',
    tabs: [
      ['/progress/', 'Overview'],
      ['/revision/', 'Revision'],
      ['/notebook/', 'Mistakes'],
    ],
  },
  { href: '/settings/', label: 'Settings', icon: 'settings', also: ['/preferences/'] },
];

const SIDEBAR_KEY = 'sqlmentor-sidebar';

function ThemeButton() {
  const { dark, set } = useTheme();
  return (
    <button
      type="button"
      className="rounded-md p-1.5 text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-800"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => set(dark ? 'light' : 'dark')}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { engine, retry } = useEngine();
  const { loaded, warning, events } = useProgress();
  const now = useNow();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const aside = useRef<HTMLElement>(null);
  const open = openAt === path;
  const current = (href: string) => (href === '/' ? path === '/' : `${path}/`.startsWith(href));
  const section = NAV.find((item) => [item.href, ...(item.also ?? []), ...(item.tabs?.map(([href]) => href) ?? [])].some(current));

  // Only the number of reviews due is shown in the navigation; the pages explain the rest.
  const due = useMemo(() => (loaded ? situation(CONTENT, events, now).revisions.filter((r) => r.activity).length : 0), [loaded, events, now]);
  // While an interview runs, its page gets the whole window and the navigation becomes a drawer.
  const focused = loaded && path.startsWith('/interview') && sessions(events).some((s) => !s.end);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  const toggleSidebar = () => {
    const rail = (aside.current?.offsetWidth ?? 232) < 100;
    const next = rail ? 'expanded' : 'collapsed';
    document.documentElement.dataset.sidebar = next;
    try {
      localStorage.setItem(SIDEBAR_KEY, next);
    } catch {
      // The choice then lasts until the page is closed.
    }
  };

  return (
    <div className="flex min-h-screen">
      {open && <button type="button" tabIndex={-1} aria-hidden="true" className="fixed inset-0 z-30 bg-black/40" onClick={() => setOpenAt(null)} />}

      <aside
        ref={aside}
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col justify-between gap-6 overflow-y-auto border-r border-gray-200 bg-gray-100 p-3 transition-transform duration-200 dark:border-gray-800 dark:bg-gray-900 ${
          open ? 'translate-x-0' : 'invisible -translate-x-full'
        } ${focused ? '' : 'md:visible md:sticky md:top-0 md:h-screen md:w-[var(--sb)] md:shrink-0 md:translate-x-0'}`}
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2 rounded-md">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-700 font-heading text-sm font-bold text-white dark:bg-blue-400 dark:text-blue-950">
                S
              </span>
              <span className="sb-label font-heading text-base font-bold">SQLMentor</span>
            </Link>
            <span className="flex items-center">
              {open && (
                <button type="button" className="rounded-md p-1.5 hover:bg-gray-200 dark:hover:bg-gray-800 md:hidden" aria-label="Close menu" onClick={() => setOpenAt(null)}>
                  <Icon name="close" />
                </button>
              )}
            </span>
          </div>

          <nav aria-label="Main" className="flex flex-col gap-1">
            {NAV.map((item) => {
              const active = item === section;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  onClick={() => setOpenAt(null)}
                  className={`flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-sm ${
                    active
                      ? 'border-gray-200 bg-white font-semibold text-blue-800 dark:border-gray-700 dark:bg-gray-800 dark:text-blue-300'
                      : 'border-transparent text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800'
                  }`}
                >
                  <Icon name={item.icon} />
                  <span className="sb-label flex-1">{item.label}</span>
                  {item.href === '/progress/' && due > 0 && (
                    <span className="sb-label rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 tabular dark:bg-amber-950 dark:text-amber-200" data-testid="due-badge">
                      {due}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-200 pt-3 dark:border-gray-800">
          <div className="flex items-center justify-between">
            <ThemeButton />
            <button
              type="button"
              className="hidden rounded-md p-1.5 text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-800 md:block"
              aria-label="Collapse or expand the sidebar"
              onClick={toggleSidebar}
            >
              <Icon name="panel" />
            </button>
          </div>
          <p className={`sb-label sb-note sb-hide px-1 text-xs ${muted}`}>
            Stored only in this browser.{' '}
            <Link className={link} href="/settings/">
              Export a backup
            </Link>
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className={`flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-gray-950 ${focused ? '' : 'md:hidden'}`}>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-md p-1.5 text-sm font-medium hover:bg-gray-200 dark:hover:bg-gray-800"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpenAt(open ? null : path)}
          >
            <Icon name="menu" />
            <span>Menu</span>
          </button>
          <span className="font-heading text-base font-bold">SQLMentor</span>
          <span className="flex items-center gap-2">
            {due > 0 && (
              <Link href="/revision/" className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {due} due
              </Link>
            )}
            <ThemeButton />
          </span>
        </div>

        {engine.status === 'failed' && (
          <div role="alert" className="flex flex-wrap items-center gap-3 bg-red-100 px-4 py-2 text-sm text-red-900 dark:bg-red-950 dark:text-red-200">
            <span>{engine.message}</span>
            <button className={`${button} border-red-400`} onClick={retry}>
              Try again
            </button>
          </div>
        )}
        {warning && (
          <p role="alert" className="bg-amber-100 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {warning}{' '}
            <Link className="underline" href="/settings/">
              Download a backup of what is loaded
            </Link>
          </p>
        )}

        {section?.tabs && section.tabs.some(([href]) => current(href)) && (
          <nav aria-label="Section" className="flex gap-1 overflow-x-auto border-b border-gray-200 px-3 pt-2 dark:border-gray-800 md:px-5">
            {section.tabs.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href) ? 'page' : undefined}
                className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                  current(href) ? 'border-blue-700 text-blue-800 dark:border-blue-400 dark:text-blue-300' : `border-transparent ${muted} hover:text-gray-900 dark:hover:text-gray-100`
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}

        <InterviewKeeper />
        <main className="flex-1">{loaded ? children : <p className={`p-6 text-sm ${muted}`}>Loading your progress…</p>}</main>

        <footer className="border-t border-gray-200 px-4 py-3 text-xs text-gray-600 dark:border-gray-800 dark:text-gray-400">
          Your queries and progress stay in this browser.{' '}
          <a className={link} href="/third-party-licences.txt">
            Third-party licences
          </a>
        </footer>
      </div>
    </div>
  );
}
