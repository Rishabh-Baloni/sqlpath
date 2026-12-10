'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { CONTENT } from '../content';
import { CONCEPTS } from '../content/curriculum';
import { PATTERNS, type Pattern } from '../content/patterns';
import { records } from '../learning/evidence';
import { unitNeeds } from '../learning/prerequisites';
import { Icon, type IconName } from './icons';
import { PageHeader } from './kit';
import { LEVELS } from './labels';
import { STATUS, statusOf } from './library';
import { useProgress } from './providers';
import SqlCode from './SqlCode';
import { card, heading, muted, page, plain, primary, quiet, tag } from './ui';

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};
// A plain fragment link adds a history entry the router does not know, so Back to it later would
// leave the other page on screen. Pushing through the History API keeps the router informed.
const choose = (event: MouseEvent, id: string) => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.pushState(null, '', `#${id}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
const number = (index: number) => String(index + 1).padStart(2, '0');
const LEVEL_COLOUR = { easy: 'text-ok', medium: 'text-warn', hard: 'text-bad' };
const sub = 'text-sm font-semibold';

/** Every pattern stays on screen with one in focus; the address names it. */
export default function PatternsView() {
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => '');
  const index = Math.max(0, PATTERNS.findIndex((p) => p.id === hash));

  // Where the detail sits below the cards, bring it into view.
  useEffect(() => {
    if (hash && window.matchMedia('(max-width: 1023px)').matches) document.getElementById('pattern-detail')?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className={page}>
      <PageHeader title="Pattern Library" eyebrow={`${PATTERNS.length} patterns`} />
      {/* On desktop both sides share one height, so they line up and stay put when the pattern changes. */}
      <div className="grid grid-cols-1 gap-4 lg:h-[clamp(44rem,calc(100dvh-7rem),50rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[minmax(0,1fr)]">
        <nav aria-label="Patterns" className="lg:min-h-0">
          <ul className="grid auto-rows-fr grid-cols-2 gap-2 lg:h-full lg:grid-rows-7">
            {PATTERNS.map((p, i) => {
              const on = i === index;
              return (
                <li key={p.id} className="min-h-0">
                  <a
                    href={`#${p.id}`}
                    onClick={(event) => choose(event, p.id)}
                    aria-current={on ? 'true' : undefined}
                    className={`flex h-full flex-col gap-0.5 overflow-hidden rounded-lg border px-3 py-2 shadow-card transition duration-150 hover:-translate-y-0.5 hover:border-brand hover:shadow-lift ${on ? 'border-brand bg-low ring-1 ring-brand' : 'border-line bg-paper'}`}
                  >
                    <span className="font-mono text-[11px] font-bold text-brand">{number(i)}</span>
                    <span className="text-[13px] font-semibold leading-[18px] lg:line-clamp-2" title={p.name}>{p.name}</span>
                    <span className={`mt-auto font-mono text-[11px] lg:truncate ${muted}`}>{p.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <Detail key={PATTERNS[index].id} pattern={PATTERNS[index]} position={index} />
      </div>
    </div>
  );
}

function Detail({ pattern: p, position }: { pattern: Pattern; position: number }) {
  const { events } = useProgress();
  const map = records(CONTENT, events);
  const unit = CONTENT.units.find((u) => u.id === p.unit)!;
  const needs = unitNeeds(unit);
  const [copied, setCopied] = useState<'' | 'Copied' | 'Could not copy'>('');
  const lessonLinks: [stage: string, icon: IconName, label: string][] = [
    ['demo', 'route', 'Worked example'],
    ['mistakes', 'mistakes', 'Common mistakes'],
  ];

  const copy = () => {
    void (navigator.clipboard?.writeText(p.sql) ?? Promise.reject()).then(
      () => setCopied('Copied'),
      () => setCopied('Could not copy'),
    );
  };

  return (
    <section id="pattern-detail" aria-label={p.name} className={`${card} flex scroll-mt-16 flex-col gap-3 p-4 lg:min-h-0 lg:gap-2 lg:overflow-y-auto lg:py-3`}>
      <header>
        <p className="font-mono text-[11px] uppercase tracking-wide text-brand">Pattern {number(position)}</p>
        <h2 className="font-heading text-xl font-bold leading-7">{p.name}</h2>
        <p className={`text-sm ${muted}`}>{p.solves}</p>
      </header>

      <div className="rounded-md border-l-4 border-brand bg-low px-3 py-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-brand">
          <Icon name="search" size={15} />
          How to recognise it
        </h3>
        <ul className="text-sm">
          {p.recognise.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <dt className={sub}>Techniques</dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {p.techniques.map((t) => (
              <span key={t} className={`${tag} !whitespace-normal`}>
                {t}
              </span>
            ))}
          </dd>
        </div>
        {needs.length > 0 && (
          <div>
            <dt className={sub}>Prerequisites</dt>
            <dd className={`mt-1 text-[13px] ${muted}`}>{needs.map((c) => CONCEPTS[c]).join(', ')}</dd>
          </div>
        )}
      </dl>

      {/* The query takes the spare height, and scrolls when it is longer than that. */}
      <div className="lg:flex lg:min-h-32 lg:flex-1 lg:flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-md border border-line bg-mid px-3 py-1">
          <h3 className={`mr-auto ${sub}`}>Example query</h3>
          <span role="status" className={`text-xs ${muted}`}>
            {copied}
          </span>
          <button type="button" className={quiet} onClick={copy}>
            Copy
          </button>
          <Link className={primary} href={`/learn/${p.unit}/#try`}>
            Try query
            <Icon name="arrow" size={14} />
          </Link>
        </div>
        <SqlCode sql={p.sql} className="rounded-b-md border border-t-0 border-line bg-low p-3 lg:min-h-0 lg:flex-1 lg:py-2" />
        <p className={`mt-1 text-xs ${muted}`}>
          {p.sample
            ? `Reads a sample table, ${p.sample}. The lesson “${unit.title}” uses different data.`
            : `To run it, copy it into the editor in the lesson “${unit.title}”.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {lessonLinks.map(([stage, icon, label]) => (
          <Link key={stage} className={plain} href={`/learn/${p.unit}/#${stage}`}>
            <Icon name={icon} size={15} />
            {label}
          </Link>
        ))}
      </div>

      <div className="lg:mt-auto">
        <h3 className={heading}>Related practice</h3>
        <ul className="mt-1 divide-y divide-line border-y border-line">
          {p.practice.map((id) => {
            const exercise = CONTENT.exercises.find((e) => e.id === id)!;
            const status = STATUS[statusOf(map.get(id)!)];
            return (
              <li key={id}>
                <Link className="group flex min-h-11 items-center gap-3 px-1 text-sm hover:bg-low md:min-h-9 lg:min-h-8" href={`/exercise/${id}/`}>
                  <span className={`inline-flex ${status.colour}`} title={status.help}>
                    <Icon name={status.icon} size={16} />
                    <span className="sr-only">{status.label}: </span>
                  </span>
                  <span className="mr-auto font-medium group-hover:text-brand">{exercise.title}</span>
                  <span className={`text-[13px] font-medium ${LEVEL_COLOUR[exercise.difficulty]}`}>{LEVELS[exercise.difficulty]}</span>
                  <Icon name="chevronRight" size={14} className="shrink-0 text-soft group-hover:text-brand" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
