'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { CONTENT } from '../content';
import { CONCEPTS } from '../content/curriculum';
import { PATTERNS, type Pattern } from '../content/patterns';
import { unitNeeds } from '../learning/prerequisites';
import { Icon } from './icons';
import { Difficulty } from './kit';
import { code, eyebrow, link, muted, title } from './ui';

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

/** A browsable collection with one pattern in focus; the address names it. */
export default function PatternsView() {
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => '');
  const chosen = PATTERNS.find((p) => p.id === hash);
  const shown = chosen ?? PATTERNS[0];

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      {/* On narrower screens the list and the detail take turns. */}
      <div className={`mx-auto w-full max-w-3xl space-y-6 px-4 py-6 md:px-8 md:py-10 ${chosen ? 'hidden xl:block' : ''}`}>
        <header className="border-b border-line pb-6">
          <p className={`mb-1 ${eyebrow}`}>{PATTERNS.length} reusable interview patterns</p>
          <h1 className={title}>Pattern Library</h1>
          <p className={`mt-2 text-[15px] ${muted}`}>Problem shapes that come up often, and how to spot them. Pick one to see it in detail.</p>
        </header>
        <nav aria-label="Patterns">
          <ul className="divide-y divide-line border-b border-line">
            {PATTERNS.map((p) => (
              <li key={p.id}>
                <a
                  href={`#${p.id}`}
                  aria-current={p === shown ? 'true' : undefined}
                  className={`flex items-start gap-3 px-2 py-4 hover:bg-low ${p === shown ? 'xl:bg-low' : ''}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading text-lg font-semibold">{p.name}</span>
                    <span className="block">{p.solves}</span>
                    <span className={`block font-mono text-xs ${muted}`}>Clue: {p.recognise.join(' · ')}</span>
                  </span>
                  <Icon name="chevronRight" size={16} className="mt-1 shrink-0 text-brand" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className={`border-line bg-paper xl:sticky xl:top-0 xl:h-screen xl:overflow-y-auto xl:border-l ${chosen ? '' : 'hidden xl:block'}`}>
        <Detail key={shown.id} pattern={shown} />
      </div>
    </div>
  );
}

function Detail({ pattern: p }: { pattern: Pattern }) {
  const unit = CONTENT.units.find((u) => u.id === p.unit)!;
  const needs = unitNeeds(unit);

  return (
    <section aria-label={p.name} className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 md:px-8 md:py-10">
      <button
        type="button"
        className={`flex min-h-11 items-center gap-1 text-sm font-medium xl:hidden ${muted}`}
        onClick={() => {
          history.pushState(null, '', window.location.pathname);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }}
      >
        <Icon name="chevronLeft" size={16} />
        All patterns
      </button>
      <header className="border-b border-line pb-4">
        <p className={`uppercase tracking-wide ${eyebrow}`}>Pattern detail</p>
        <h2 className="font-heading text-[28px] font-semibold leading-[34px]">{p.name}</h2>
      </header>
      <div>
        <h3 className="text-sm font-semibold">What it solves</h3>
        <p className={muted}>{p.solves}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold">How to recognise it</h3>
        <ul className={`list-disc pl-5 ${muted}`}>
          {p.recognise.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      <dl className="grid gap-4 border-y border-line py-4 sm:grid-cols-2">
        <div>
          <dt className={`text-xs font-medium ${muted}`}>Techniques</dt>
          <dd>{p.techniques}</dd>
        </div>
        {needs.length > 0 && (
          <div>
            <dt className={`text-xs font-medium ${muted}`}>Prerequisites</dt>
            <dd>{needs.map((c) => CONCEPTS[c]).join(', ')}</dd>
          </div>
        )}
      </dl>
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Example query from the lesson</h3>
          <Link className={link} href={`/learn/${p.unit}/#try`}>
            Try it
          </Link>
        </div>
        <pre className={code}>{unit.example.sql}</pre>
        <p>
          Worked example and common mistakes:{' '}
          <Link className={link} href={`/learn/${p.unit}/`}>
            {unit.title}
          </Link>
        </p>
      </div>
      <div>
        <h3 className="mb-1 text-sm font-semibold">Related practice</h3>
        <ul className="divide-y divide-line border-y border-line">
          {p.practice.map((id) => {
            const exercise = CONTENT.exercises.find((e) => e.id === id)!;
            return (
              <li key={id} className="flex min-h-11 items-center justify-between gap-3">
                <Link className="hover:text-brand hover:underline" href={`/exercise/${id}/`}>
                  {exercise.title}
                </Link>
                <Difficulty level={exercise.difficulty} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
