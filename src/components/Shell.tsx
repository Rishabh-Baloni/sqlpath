'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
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

function ThemeButton() {
  const { dark, set } = useTheme();
  return (
    <button
      type="button"
      className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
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
  const current = (href: string) => (href === '/' ? path === '/' : `${path}/`.startsWith(href));
  const section = NAV.find((item) => [item.href, ...(item.also ?? []), ...(item.tabs?.map(([href]) => href) ?? [])].some(current));

  // Only the number of reviews due is shown in the navigation; the pages explain the rest.
  const due = useMemo(() => (loaded ? situation(CONTENT, events, now).revisions.filter((r) => r.activity).length : 0), [loaded, events, now]);
  // While an interview runs, its page gets the whole window and the navigation becomes a drawer.
  const focused = loaded && path.startsWith('/interview') && sessions(events).some((s) => !s.end);

  return (
    <div className="flex min-h-screen flex-col pb-[var(--tabbar)]" data-focused={focused || undefined}>
      <header className="z-30 border-b border-gray-200 bg-white md:sticky md:top-0 dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 md:px-6">
          <Link href="/" className="flex items-center gap-2 rounded-lg">
            <Logo />
            <span className="font-heading text-base font-bold">SQLPath</span>
          </Link>
          {!focused && (
            <nav
              aria-label="Main"
              className="fixed inset-x-0 bottom-0 z-30 grid h-[3.75rem] grid-cols-6 border-t border-gray-200 bg-white md:static md:flex md:h-auto md:gap-1 md:border-0 dark:border-gray-800 dark:bg-gray-900"
            >
              {NAV.map((item) => {
                const active = item === section;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium md:flex-row md:gap-2 md:rounded-lg md:px-3 md:py-2 md:text-sm ${
                      active
                        ? 'text-blue-700 md:bg-gray-100 md:text-gray-900 dark:text-blue-300 dark:md:bg-gray-800 dark:md:text-gray-100'
                        : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                    }`}
                  >
                    <Icon name={item.icon} className="md:hidden" />
                    <span>{item.label}</span>
                    {item.href === '/progress/' && due > 0 && (
                      <span className="absolute right-1 top-1 rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-900 tabular md:static dark:bg-amber-950 dark:text-amber-200" data-testid="due-badge">
                        {due}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
          <span className="ml-auto">
            <ThemeButton />
          </span>
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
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
          <nav aria-label="Section" className="flex justify-start gap-1 overflow-x-auto px-3 pt-4 md:justify-center">
            {section.tabs.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href) ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${
                  current(href) ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900' : `${muted} hover:bg-gray-100 dark:hover:bg-gray-800`
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}

        <InterviewKeeper />
        <main className="flex-1">{loaded ? children : <p className={`p-6 text-sm ${muted}`}>Loading your progress…</p>}</main>

        <footer className="px-4 py-6 text-center text-xs text-gray-600 dark:text-gray-400">
          Your queries and progress stay in this browser.{' '}
          <a className={link} href="/third-party-licences.txt">
            Third-party licences
          </a>
        </footer>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-blue-700 dark:fill-blue-400" />
      <path d="M9 23h9a4 4 0 0 0 0-8h-4a3 3 0 0 1 0-6h8" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-white dark:stroke-blue-950" />
      <circle cx="9" cy="23" r="2.8" className="fill-white dark:fill-blue-950" />
      <circle cx="23" cy="9" r="2.8" className="fill-white dark:fill-blue-950" />
    </svg>
  );
}
