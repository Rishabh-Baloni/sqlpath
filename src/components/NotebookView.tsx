'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { CONCEPT_INFO, CONCEPTS, SKILL_NAMES, type ConceptId } from '../content/curriculum';
import type { SkillId } from '../content/types';
import { records, type ExerciseRecord } from '../learning/evidence';
import { ids } from '../learning/events';
import { mistakes, needsAttention, type MistakeGroup, type MistakeStatus, type Occurrence } from '../learning/mistakes';
import { mistakeStep, relatedProblems } from '../learning/revision';
import type { ProgressRepository } from '../storage/repository';
import { SqlBlock } from './blocks';
import { Icon, type IconName } from './icons';
import { Chip, PageHeader } from './kit';
import { CERTAINTY_LABELS, date, MISTAKE_STATUS_LABELS } from './labels';
import { useNow, useProgress } from './providers';
import SqlCode from './SqlCode';
import { card, field, heading, link, muted, plain, primary, page, quiet, tag } from './ui';

const SHOWN = 10;
const TONE: Record<MistakeStatus, 'info' | 'warning' | 'success'> = {
  new: 'info', recurring: 'warning', recurred: 'warning', reinforcing: 'info', improved: 'success', resolved: 'success',
};
const sqlBox = 'whitespace-pre-wrap break-words rounded-md border border-line bg-low p-3';
const meta = `text-xs ${muted}`;
const cell = 'px-3 py-2.5 align-middle';
/** Columns that fold into the first cell on narrow screens. */
const wide = 'hidden md:table-cell';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const frequency = (g: MistakeGroup) => `${plural(g.distinct, 'answer')} on ${plural(g.exercises.length, 'problem')}`;

function archive(repository: ProgressRepository, key: string, archived: boolean) {
  void repository.record({ id: ids.archive(key), type: 'archive', at: Date.now(), key, archived });
}

const skillOf = (g: MistakeGroup): SkillId | undefined => (g.concept ? CONCEPT_INFO[g.concept].skill : g.occurrences[0].exercise.skills[0]);

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-soft">
      {label}
      <select className={`${field} w-full min-w-0`} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Empty({ icon, head, children, action }: { icon: IconName; head: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={`${card} flex flex-col items-center gap-2 px-4 py-10 text-center`}>
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-low text-brand">
        <Icon name={icon} size={24} />
      </span>
      <p className={heading} data-testid="notebook-empty">
        {head}
      </p>
      {children && <p className={`max-w-md text-sm ${muted}`}>{children}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export default function NotebookView() {
  const { events } = useProgress();
  const now = useNow();
  const [skill, setSkill] = useState('');
  const [concept, setConcept] = useState('');
  const [status, setStatus] = useState('');
  const [days, setDays] = useState(0);
  const [archived, setArchived] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const map = records(CONTENT, events);
  const all = mistakes(CONTENT, events);
  const shown = all.filter(
    (g) =>
      g.archived === archived &&
      (!skill || skillOf(g) === skill) &&
      (!concept || g.concept === concept) &&
      (!status || g.status === status) &&
      (!days || g.lastAt >= now - days * 86_400_000),
  );
  const resolved = shown.filter((g) => g.status === 'resolved');
  const attention = shown.filter((g) => g.status !== 'resolved' && (needsAttention(g) || g.status === 'recurring' || g.status === 'recurred'));
  const rest = shown.filter((g) => !resolved.includes(g) && !attention.includes(g)).sort((a, b) => b.lastAt - a.lastAt);
  const broken = events
    .flatMap((e) => (e.type === 'attempt' && (e.verdict === 'syntax_error' || e.verdict === 'execution_error') ? [e] : []))
    .sort((a, b) => b.at - a.at)
    .slice(0, 5);
  const skills = [...new Set(all.flatMap((g) => skillOf(g) ?? []))];
  const concepts = [...new Set(all.flatMap((g) => g.concept ?? []))] as ConceptId[];
  const open = shown.find((g) => g.key === selected);

  const kept = all.filter((g) => !g.archived);
  const figures: [string, number, IconName][] = [
    ['To revisit', kept.filter((g) => g.status !== 'resolved').length, 'history'],
    ['Recurring', kept.filter((g) => g.status === 'recurring' || g.status === 'recurred').length, 'alert'],
    ['Resolved', kept.filter((g) => g.status === 'resolved').length, 'check'],
  ];
  const filtered = !!(skill || concept || status || days || archived);
  const clear = () => {
    setSkill('');
    setConcept('');
    setStatus('');
    setDays(0);
    setArchived(false);
  };
  const clearButton = (
    <button type="button" className={quiet} onClick={clear}>
      <Icon name="close" size={14} />
      Clear filters
    </button>
  );
  const groups: [string, MistakeGroup[]][] = [
    ['Needs attention', attention],
    ['Other mistakes, most recent first', rest],
    ['Resolved', resolved],
  ];

  return (
    <div className={page}>
      <PageHeader title="Mistake Notebook" eyebrow="Learn from past answers and strengthen weak concepts" />

      <ul className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="notebook-figures">
        {figures.map(([label, value, icon]) => (
          <li key={label} className={`${card} flex items-center gap-3 p-3`}>
            <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-md bg-low text-brand sm:grid">
              <Icon name={icon} size={20} />
            </span>
            <p className="min-w-0">
              <span className="block font-heading text-2xl font-bold leading-7 tabular">{value}</span>
              <span className="block text-xs font-semibold sm:text-[13px]">{label}</span>
            </p>
          </li>
        ))}
      </ul>

      <div className={`${card} grid grid-cols-2 items-end gap-3 p-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]`} role="group" aria-label="Filters">
        <Select label="Skill" value={skill} onChange={setSkill} options={skills.map((s) => [s, SKILL_NAMES[s] ?? s])} />
        <Select label="Concept" value={concept} onChange={setConcept} options={concepts.map((c) => [c, CONCEPTS[c]])} />
        <Select label="Status" value={status} onChange={setStatus} options={Object.entries(MISTAKE_STATUS_LABELS)} />
        <Select label="Last seen" value={days ? String(days) : ''} onChange={(v) => setDays(Number(v))} options={[['7', 'In the last 7 days'], ['30', 'In the last 30 days']]} />
        <div className="col-span-2 flex flex-wrap items-center gap-x-3 lg:col-span-1">
          <label className="flex min-h-11 items-center gap-2 whitespace-nowrap text-sm md:min-h-9">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Show archived
          </label>
          {filtered && clearButton}
        </div>
      </div>

      {!shown.length &&
        (!all.length ? (
          <Empty
            icon="book"
            head="No mistakes recorded yet."
            action={
              <Link className={primary} href="/practice/">
                Start practising
                <Icon name="arrow" size={16} />
              </Link>
            }
          >
            When a submitted answer returns the wrong result, it is recorded here and grouped with similar ones. Runs and syntax errors are not counted.
          </Empty>
        ) : !filtered ? (
          <Empty icon="archive" head="Every recorded mistake is archived.">
            Tick “Show archived” to see them.
          </Empty>
        ) : (
          <Empty icon="search" head="Nothing matches these filters." action={clearButton} />
        ))}

      {shown.length > 0 && (
        <div className={`${card} overflow-hidden`}>
          <table className="w-full text-left">
            <thead className="border-b border-line bg-low text-xs text-soft">
              <tr>
                <th scope="col" className={cell}>Mistake</th>
                <th scope="col" className={`${cell} ${wide}`}>Status</th>
                <th scope="col" className={`${cell} ${wide}`}>Frequency</th>
                <th scope="col" className={`${cell} ${wide}`}>Last seen</th>
                <th scope="col" className={cell}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            {groups.map(
              ([title, list]) =>
                list.length > 0 && (
                  <tbody key={title} className="divide-y divide-line border-b border-line last:border-b-0">
                    <tr>
                      <th scope="rowgroup" colSpan={5} className="px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-soft">
                        {title}
                      </th>
                    </tr>
                    {list.map((g) => {
                      const last = g.occurrences[0].exercise;
                      const chip = <Chip tone={TONE[g.status]}>{MISTAKE_STATUS_LABELS[g.status]}</Chip>;
                      return (
                        <tr key={g.key} data-testid="mistake" data-key={g.key} className="hover:bg-low">
                          <td className={cell}>
                            <button type="button" className="text-left text-sm font-semibold hover:text-brand" aria-haspopup="dialog" onClick={() => setSelected(g.key)}>
                              {g.title}
                            </button>
                            <p className={meta}>{g.concept ? CONCEPTS[g.concept] : last.title}</p>
                            <div className="mt-1 space-y-1 md:hidden">
                              {chip}
                              <p className={meta}>
                                {frequency(g)} · {date(g.lastAt)}
                              </p>
                            </div>
                          </td>
                          <td className={`${cell} ${wide}`}>{chip}</td>
                          <td className={`${cell} ${wide} text-[13px]`}>{frequency(g)}</td>
                          <td className={`${cell} ${wide} font-mono text-xs`}>{date(g.lastAt)}</td>
                          <td className={`${cell} text-right`}>
                            <div className="flex flex-col items-end gap-1.5 lg:flex-row lg:justify-end">
                              <button type="button" className={plain} aria-haspopup="dialog" aria-label={`Review ${g.title}`} onClick={() => setSelected(g.key)}>
                                Review
                              </button>
                              <Link className={quiet} aria-label={`Retry ${last.title}`} href={`/exercise/${last.id}/`}>
                                Retry
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ),
            )}
          </table>
        </div>
      )}

      {broken.length > 0 && (
        <details className={`${card} px-3 py-2`}>
          <summary className="cursor-pointer py-1 text-sm font-medium">Queries that did not run (not treated as misunderstandings)</summary>
          <ul className="mt-2 space-y-3">
            {broken.map((a) => (
              <li key={a.id} className="space-y-1">
                <p className={meta}>
                  {map.get(a.exerciseId)?.exercise.title ?? a.exerciseId} · {date(a.at)}
                </p>
                <SqlCode sql={a.sql} className={sqlBox} />
              </li>
            ))}
          </ul>
        </details>
      )}

      {open && <Details key={open.key} group={open} map={map} onClose={() => setSelected(null)} />}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2 rounded-lg border border-line p-3">
    <h3 className="text-sm font-bold">{title}</h3>
    {children}
  </section>
);

/** One mistake in a side panel: a native modal dialog, which holds focus and closes on Escape. */
function Details({ group, map, onClose }: { group: MistakeGroup; map: Map<string, ExerciseRecord>; onClose: () => void }) {
  const { repository, events } = useProgress();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const unit = CONTENT.units.find((u) => u.id === group.unitId);
  const lesson = unit?.mistakes.find((m) => m.id === group.mistakeId);
  const related = relatedProblems(map, group);
  const step = needsAttention(group) ? mistakeStep(CONTENT, events, map, group) : null;
  const latest = group.occurrences[0].exercise;
  const concepts = [...new Set([group.concept, ...group.occurrences.flatMap((o) => o.exercise.concepts)])].filter((c): c is ConceptId => !!c);

  return (
    <dialog
      ref={dialog}
      aria-label={group.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="my-0 ml-auto mr-0 h-dvh max-h-none w-[min(40rem,100vw)] max-w-none border-l border-line bg-paper p-0 text-ink shadow-lift backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-2 border-b border-line bg-low py-2 pl-4 pr-2">
          <div className="min-w-0 space-y-1">
            <h2 className="font-heading text-lg font-bold leading-6">{group.title}</h2>
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <span data-testid="mistake-status">
                <Chip tone={TONE[group.status]}>{MISTAKE_STATUS_LABELS[group.status]}</Chip>
              </span>
              <span className={muted}>{CERTAINTY_LABELS[group.certainty]}</span>
            </p>
          </div>
          <button type="button" className={quiet} onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <dl className="grid grid-cols-3 gap-2">
            {[
              ['Different answers', String(group.distinct)],
              ['Problems', String(group.exercises.length)],
              ['Last seen', date(group.lastAt)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md bg-low px-3 py-2">
                <dt className={meta}>{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {(group.recurrences > 0 || group.resolvedAt !== null) && (
            <p className={`text-[13px] ${muted}`}>
              {group.recurrences > 0 ? 'It came back after you had succeeded. ' : ''}
              {group.resolvedAt !== null ? `Resolved ${date(group.resolvedAt)}.` : ''}
            </p>
          )}

          {lesson && (
            <Section title="What went wrong">
              <p className="text-sm leading-6">{lesson.explanation}</p>
            </Section>
          )}

          <Section title="Recommended practice">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {step && (
                <Link className={primary} href={step.href}>
                  {step.title}
                </Link>
              )}
              {unit && (
                <Link className={link} href={`/learn/${unit.id}/#mistakes${group.mistakeId ? `:${group.mistakeId}` : ''}`}>
                  Lesson: {unit.title}
                </Link>
              )}
              {related.guided && (
                <Link className={link} href={`/exercise/${related.guided.id}/`}>
                  Guided practice
                </Link>
              )}
              {related.independent && (
                <Link className={link} href={`/exercise/${related.independent.id}/`}>
                  Independent practice
                </Link>
              )}
              {!step && !unit && !related.guided && !related.independent && <p className={muted}>No further practice is suggested for this one.</p>}
            </div>
          </Section>

          {concepts.length > 0 && (
            <Section title="Concepts in these problems">
              <p className="flex flex-wrap gap-1.5">
                {concepts.map((c) => (
                  <span key={c} className={tag}>
                    {CONCEPTS[c]}
                  </span>
                ))}
              </p>
            </Section>
          )}

          <Section title={`Previous attempts (${group.occurrences.length})`}>
            <ul className="space-y-4">
              {group.occurrences.slice(0, SHOWN).map((o) => (
                <Submission key={o.attempt.id} occurrence={o} />
              ))}
              {group.occurrences.length > SHOWN && <li className={meta}>Older submissions are kept but not listed.</li>}
            </ul>
          </Section>
        </div>

        <footer className="flex gap-2 border-t border-line bg-low p-3">
          <Link className={`flex-1 ${step ? plain : primary}`} href={`/exercise/${latest.id}/`}>
            Retry exercise
          </Link>
          <button className={`flex-1 ${plain}`} onClick={() => {
              // The mistake leaves the list, so the panel is done with.
              onClose();
              archive(repository, group.key, !group.archived);
            }}
          >
            {group.archived ? 'Restore to notebook' : 'Archive'}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

/** Student SQL and values are rendered as text only. */
function Submission({ occurrence: { attempt, exercise } }: { occurrence: Occurrence }) {
  const label = (id: string) => exercise.datasets.find((d) => d.id === id)?.label ?? id;
  // As on the exercise page: a data-specific cause makes sense only if some data was handled correctly.
  const wrongShape = attempt.diff?.some((d) => d.type === 'column_count' || d.type === 'column_names');
  const cause = attempt.passed > 0 && !wrongShape ? exercise.datasets.find((d) => attempt.failed?.includes(d.id) && d.hint)?.hint : undefined;
  return (
    <li className="space-y-2 border-b border-line pb-3 text-sm leading-6 last:border-b-0 last:pb-0" data-testid="submission">
      <p>
        <Link className={`font-semibold ${link}`} href={`/exercise/${exercise.id}/`}>
          {exercise.title}
        </Link>{' '}
        <span className={meta}>· {date(attempt.at)} · wrong result</span>
      </p>
      <SqlBlock sql={attempt.sql} />
      {attempt.diff?.length ? (
        <ul className="list-disc pl-5">
          {attempt.diff.map((d) => (
            <li key={d.dataset}>
              On {label(d.dataset)}:{' '}
              {d.type === 'order' ? 'the right rows in the wrong order'
              : d.type === 'column_count' ? 'a different number of columns'
              : d.type === 'column_names' ? 'different column names'
              : `expected ${d.expected} row(s), got ${d.actual}`}
              {d.missing.length > 0 && `. Missing, for example: ${d.missing.join(' ')}`}
              {d.extra.length > 0 && `. Unexpected, for example: ${d.extra.join(' ')}`}
            </li>
          ))}
        </ul>
      ) : (
        <p className={muted}>
          {attempt.failed?.length
            ? `Differed on ${attempt.failed.map(label).join(', ')}. The rows were not recorded for this submission.`
            : 'The details of the result were not recorded for this submission.'}
        </p>
      )}
      {cause && <p className={muted}>A possible cause: {cause}</p>}
    </li>
  );
}
