'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useSyncExternalStore } from 'react';
import { CONTENT } from '../content';
import { CONCEPTS } from '../content/curriculum';
import { records } from '../learning/evidence';
import { recommend } from '../learning/recommend';
import { OPEN } from './catalogue';
import { Icon, type IconName } from './icons';
import { Bar, PageHeader } from './kit';
import { LEVELS } from './labels';
import { browse, DEFAULT_VIEW, hasFilters, PAGE_SIZE, statusOf, topicOf, type Sort, type Status, type View } from './library';
import { useNow, useProgress } from './providers';
import TopicPicker from './TopicPicker';
import { card, field, link, muted, page, primary } from './ui';

const STATUS: Record<Status, { label: string; icon: IconName; colour: string; help: string }> = {
  new: { label: 'Not started', icon: 'circle', colour: 'text-outline', help: 'Not started: no submission or hint yet' },
  started: { label: 'Attempted', icon: 'clock', colour: 'text-brand', help: 'Attempted: not solved yet' },
  solved: { label: 'Solved', icon: 'check', colour: 'text-ok', help: 'Solved without help' },
  assisted: { label: 'Solved with help', icon: 'bulb', colour: 'text-warn', help: 'Solved with a hint or the solution' },
};
const LEVEL_COLOUR = { easy: 'text-ok', medium: 'text-warn', hard: 'text-bad' };
const SORTS: Record<Sort, string> = { number: 'Library order', title: 'Title A–Z', easiest: 'Easiest first', hardest: 'Hardest first' };

// The filters and page are kept for the tab, so returning from an exercise shows the same list.
const KEY = 'sqlpath-library';
const listeners = new Set<() => void>();
let memory = '';
const read = () => {
  try {
    return window.sessionStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
};
const write = (view: View) => {
  memory = JSON.stringify(view);
  try {
    window.sessionStorage.setItem(KEY, memory);
  } catch {
    // Storage can be blocked; the view then lasts until the page is reloaded.
  }
  listeners.forEach((notify) => notify());
};
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

function useView(): [View, (view: View) => void] {
  const saved = useSyncExternalStore(subscribe, read, () => '');
  const view = useMemo((): View => {
    try {
      return saved ? { ...DEFAULT_VIEW, ...(JSON.parse(saved) as Partial<View>) } : DEFAULT_VIEW;
    } catch {
      return DEFAULT_VIEW;
    }
  }, [saved]);
  return [view, write];
}

const th = 'px-2 py-2 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-soft sm:px-3';
const pageButton = (on: boolean) =>
  `inline-flex min-h-11 min-w-10 items-center justify-center rounded-md border px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 md:min-h-8 md:min-w-8 ${on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-paper text-soft enabled:hover:border-brand enabled:hover:text-brand'}`;

export default function Practice() {
  const router = useRouter();
  const { events } = useProgress();
  const now = useNow();
  const [view, setView] = useView();
  const map = records(CONTENT, events);
  const statusFor = (id: string) => statusOf(map.get(id)!);
  const result = browse(OPEN, view, statusFor);
  const next = recommend(CONTENT, events, now);
  const suggested = OPEN.find((e) => e.id === next.exerciseId);
  const solvedIn = (list: typeof OPEN) => list.filter((e) => map.get(e.id)!.solvedAt !== null).length;
  const solved = solvedIn(OPEN);

  // Any change to what is listed starts again at the first page.
  const change = (patch: Partial<View>) => setView({ ...view, page: 1, ...patch });
  const from = result.total ? (result.page - 1) * PAGE_SIZE + 1 : 0;

  const summary: [label: string, value: string, done: number, max: number, tone: 'accent' | 'success' | 'warning', colour: string][] = [
    ['Total exercises', String(OPEN.length), solved, OPEN.length, 'accent', 'text-brand'],
    ...(['easy', 'medium', 'hard'] as const).map((level) => {
      const list = OPEN.filter((e) => e.difficulty === level);
      const done = solvedIn(list);
      const tone = level === 'easy' ? 'success' : level === 'medium' ? 'warning' : 'accent';
      return [`${LEVELS[level]} solved`, `${done}/${list.length}`, done, list.length, tone, LEVEL_COLOUR[level]] as [string, string, number, number, typeof tone, string];
    }),
  ];

  return (
    <div className={page}>
      <PageHeader
        title="Exercise Library"
        eyebrow={`${solved} / ${OPEN.length} solved`}
        actions={
          suggested &&
          next.href && (
            <>
              <span className={`text-[13px] ${muted}`}>Next: {suggested.title}</span>
              <Link className={primary} href={next.href}>
                Solve now
                <Icon name="arrow" size={14} />
              </Link>
            </>
          )
        }
      />

      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {summary.map(([label, value, done, max, tone, colour]) => (
          <li key={label} className={`${card} space-y-1.5 px-3 py-2.5 md:px-4`}>
            <p className="flex items-baseline justify-between gap-2">
              <span className={`text-[13px] ${muted}`}>{label}</span>
              <span className={`font-heading text-xl font-bold tabular ${colour}`}>{value}</span>
            </p>
            <Bar value={done} max={max} tone={tone} />
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2" role="search">
        <input
          type="search"
          aria-label="Search"
          placeholder="Search by title or SQL concept…"
          value={view.search}
          onChange={(e) => change({ search: e.target.value })}
          className={`min-w-0 flex-1 basis-56 ${field}`}
        />
        <TopicPicker value={view.topic} onChange={(topic) => change({ topic })} />
        <select aria-label="Difficulty" value={view.level} onChange={(e) => change({ level: e.target.value as View['level'] })} className={`flex-1 sm:flex-none ${field}`}>
          <option value="">Any difficulty</option>
          {Object.entries(LEVELS).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
        <select aria-label="Status" value={view.status} onChange={(e) => change({ status: e.target.value as View['status'] })} className={`flex-1 sm:flex-none ${field}`}>
          <option value="">Any status</option>
          {Object.entries(STATUS).map(([id, s]) => (
            <option key={id} value={id}>
              {s.label}
            </option>
          ))}
        </select>
        <select aria-label="Sort by" value={view.sort} onChange={(e) => change({ sort: e.target.value as Sort })} className={`flex-1 sm:flex-none ${field}`}>
          {Object.entries(SORTS).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
        {hasFilters(view) && (
          <button type="button" className={`min-h-11 text-sm md:min-h-9 ${link}`} onClick={() => setView({ ...DEFAULT_VIEW, sort: view.sort })}>
            Clear filters
          </button>
        )}
      </div>

      <div className={`${card} overflow-hidden`}>
        {result.total > 0 ? (
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Exercises, page {result.page} of {result.pages}</caption>
            <thead className="border-b border-line bg-low">
              <tr>
                <th scope="col" className={`${th} w-16 text-center`}>Status</th>
                <th scope="col" className={th}>Exercise</th>
                <th scope="col" className={`${th} hidden w-[26%] md:table-cell`}>Topic</th>
                <th scope="col" className={`${th} hidden w-36 sm:table-cell`}>Difficulty</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((e) => {
                const s = STATUS[statusFor(e.id)];
                const level = <span className={`text-[13px] font-medium ${LEVEL_COLOUR[e.difficulty]}`}>{LEVELS[e.difficulty]}</span>;
                return (
                  <tr
                    key={e.id}
                    className="group cursor-pointer border-b border-line transition-colors last:border-b-0 even:bg-low/40 hover:bg-low hover:shadow-[inset_3px_0_0_var(--color-brand)]"
                    onClick={(event) => {
                      // The title is a real link; the rest of the row opens the same page.
                      if (!(event.target as HTMLElement).closest('a')) router.push(`/exercise/${e.id}/`);
                    }}
                  >
                    <td className="px-2 text-center sm:px-3" title={s.help}>
                      <span className={`inline-flex ${s.colour}`}>
                        <Icon name={s.icon} size={16} />
                        <span className="sr-only">{s.label}</span>
                      </span>
                    </td>
                    <td className="px-2 sm:px-3">
                      <Link
                        className="flex min-h-11 flex-col justify-center py-1 font-medium group-hover:text-brand md:min-h-9"
                        href={`/exercise/${e.id}/`}
                        title={e.concepts.length ? `Concepts: ${e.concepts.map((c) => CONCEPTS[c]).join(', ')}` : undefined}
                      >
                        <span>
                          <span className={`mr-2 font-mono text-xs ${muted}`}>{OPEN.indexOf(e) + 1}</span>
                          {e.title}
                        </span>
                        <span className={`text-xs font-normal md:hidden ${muted}`}>
                          {topicOf(e)}
                          <span className="sm:hidden"> · {level}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={`hidden px-3 text-[13px] md:table-cell ${muted}`}>{topicOf(e)}</td>
                    <td className="hidden px-3 sm:table-cell">{level}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="text-outline">
              <Icon name="search" size={28} />
            </span>
            <p className="font-semibold">No exercise matches these filters.</p>
            <button type="button" className={`min-h-11 text-sm ${link}`} onClick={() => setView({ ...DEFAULT_VIEW, sort: view.sort })}>
              Clear filters
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p role="status" className={`font-mono text-xs ${muted}`}>
          {result.total} matching
          {result.total > 0 && ` · showing ${from}–${from + result.rows.length - 1}`}
        </p>
        <ul className={`flex flex-wrap items-center gap-x-4 text-xs ${muted}`} aria-label="Status key">
          {Object.values(STATUS).map((s) => (
            <li key={s.label} className="flex items-center gap-1" title={s.help}>
              <span className={`inline-flex ${s.colour}`}>
                <Icon name={s.icon} size={13} />
              </span>
              {s.label}
            </li>
          ))}
        </ul>
        {result.pages > 1 && (
          <nav aria-label="Pages" className="flex flex-wrap items-center gap-1">
            <button type="button" aria-label="Previous page" className={pageButton(false)} disabled={result.page === 1} onClick={() => setView({ ...view, page: result.page - 1 })}>
              <Icon name="chevronLeft" size={14} />
            </button>
            {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Page ${n}`}
                aria-current={n === result.page ? 'page' : undefined}
                className={pageButton(n === result.page)}
                onClick={() => setView({ ...view, page: n })}
              >
                {n}
              </button>
            ))}
            <button type="button" aria-label="Next page" className={pageButton(false)} disabled={result.page === result.pages} onClick={() => setView({ ...view, page: result.page + 1 })}>
              <Icon name="chevronRight" size={14} />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
