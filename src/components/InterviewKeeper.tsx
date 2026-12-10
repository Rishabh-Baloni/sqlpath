'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { sessions } from '../learning/interview';
import { clock, finishInterview, grade } from './interviewActions';
import { useEngine, useProgress } from './providers';
import { link, rule } from './ui';

/**
 * Looks after interviews from every page: ends one whose time has run out,
 * grades answers still waiting, and points back to one in progress.
 */
export default function InterviewKeeper() {
  const { repository, events, loaded } = useProgress();
  const { engine, getClient } = useEngine();
  const path = usePathname();
  const all = sessions(events);
  const active = all.find((s) => !s.end);
  const waiting = all.find((s) => s.end && !s.result)?.id;

  useEffect(() => {
    if (!loaded || !active) return;
    const check = () => {
      if (clock() >= active.start.deadline) void finishInterview(repository, active);
    };
    const first = setTimeout(check);
    const timer = setInterval(check, 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [loaded, active, repository]);

  useEffect(() => {
    if (loaded && waiting && engine.status === 'ready') void grade(repository, waiting, getClient().execute);
  }, [loaded, waiting, engine.status, repository, getClient]);

  if (!active || path.startsWith('/interview')) return null;
  return (
    <p role="status" className={`border-b px-4 py-2 text-sm ${rule}`}>
      A mock interview is running and its timer continues.{' '}
      <Link className={link} href="/interview/">Return to it</Link>
    </p>
  );
}
