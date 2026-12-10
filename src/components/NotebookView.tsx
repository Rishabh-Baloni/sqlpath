'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import { CONCEPT_INFO, CONCEPTS, SKILL_NAMES, type ConceptId } from '../content/curriculum';
import type { SkillId } from '../content/types';
import { records, type ExerciseRecord } from '../learning/evidence';
import { ids } from '../learning/events';
import { mistakes, needsAttention, type MistakeGroup, type MistakeStatus, type Occurrence } from '../learning/mistakes';
import { mistakeStep, relatedProblems } from '../learning/revision';
import type { ProgressRepository } from '../storage/repository';
import { date } from './labels';
import { useNow, useProgress } from './providers';
import { CERTAINTY_LABELS, MISTAKE_STATUS_LABELS } from './revisionLabels';
import { PageHeader } from './kit';
import { card, code, field, heading, link, muted, plain, primary, page, tag } from './ui';

const SHOWN = 10;

function archive(repository: ProgressRepository, key: string, archived: boolean) {
  void repository.record({ id: ids.archive(key), type: 'archive', at: Date.now(), key, archived });
}

const skillOf = (g: MistakeGroup): SkillId | undefined => (g.concept ? CONCEPT_INFO[g.concept].skill : g.occurrences[0].exercise.skills[0]);

export default function NotebookView() {
  const { events } = useProgress();
  const now = useNow();
  const [skill, setSkill] = useState('');
  const [concept, setConcept] = useState('');
  const [status, setStatus] = useState('');
  const [days, setDays] = useState(0);
  const [archived, setArchived] = useState(false);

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

  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <label className="flex flex-col gap-1 text-xs font-medium">
      {label}
      <select className={field} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const section = (title: string, list: MistakeGroup[]) =>
    list.length > 0 && (
      <section aria-label={title} className="space-y-3">
        <h2 className={heading}>{title}</h2>
        {list.map((g) => (
          <Entry key={g.key} group={g} map={map} />
        ))}
      </section>
    );

  return (
    <div className={page}>
      <PageHeader
        eyebrow={`${all.filter((g) => !g.archived && g.status !== 'resolved').length} to revisit`}
        title="Mistake Notebook"
        intro="Built from submitted answers that gave wrong results. Running a query is never recorded. A pattern is named only when your SQL and the results both point to it, and even then it may be mistaken."
      />

      <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
        {select('Skill', skill, setSkill, skills.map((s) => [s, SKILL_NAMES[s] ?? s]))}
        {select('Concept', concept, setConcept, concepts.map((c) => [c, CONCEPTS[c]]))}
        {select('Status', status, setStatus, Object.entries(MISTAKE_STATUS_LABELS) as [MistakeStatus, string][])}
        {select('Last seen', days ? String(days) : '', (v) => setDays(Number(v)), [['7', 'In the last 7 days'], ['30', 'In the last 30 days']])}
        <label className="flex items-center gap-2 py-1">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
          Show archived
        </label>
      </div>

      {!shown.length && (
        <p data-testid="notebook-empty">{all.length ? 'Nothing matches these filters.' : 'No wrong answers have been recorded.'}</p>
      )}
      {section('Needs attention', attention)}
      {section('Other mistakes, most recent first', rest)}
      {section('Resolved', resolved)}

      {broken.length > 0 && (
        <details className="border-t border-line pt-3">
          <summary className="cursor-pointer font-medium">Queries that did not run (not treated as misunderstandings)</summary>
          <ul className="mt-2 space-y-2">
            {broken.map((a) => (
              <li key={a.id}>
                {date(a.at)} · {map.get(a.exerciseId)?.exercise.title ?? a.exerciseId}
                <pre className={code}>{a.sql}</pre>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Entry({ group, map }: { group: MistakeGroup; map: Map<string, ExerciseRecord> }) {
  const { repository, events } = useProgress();
  const [open, setOpen] = useState(false);
  const unit = CONTENT.units.find((u) => u.id === group.unitId);
  const lesson = unit?.mistakes.find((m) => m.id === group.mistakeId);
  const related = relatedProblems(map, group);
  const step = needsAttention(group) ? mistakeStep(CONTENT, events, map, group) : null;
  const problems = group.exercises.length;

  return (
    <article aria-label={group.title} className={`${card} space-y-3 p-4 md:p-5`} data-testid="mistake" data-key={group.key}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-heading text-lg font-semibold">{group.title}</h3>
        {group.concept && <span className={tag}>{CONCEPTS[group.concept]}</span>}
      </div>
      <p>
        <span data-testid="mistake-status">{MISTAKE_STATUS_LABELS[group.status]}</span> · {CERTAINTY_LABELS[group.certainty]}
      </p>
      <p className={muted}>
        {group.distinct} different {group.distinct === 1 ? 'answer' : 'answers'} on {problems} {problems === 1 ? 'problem' : 'problems'} · last{' '}
        {date(group.lastAt)}
        {group.recurrences > 0 ? ' · came back after you had succeeded' : ''}
        {group.resolvedAt !== null ? ` · resolved ${date(group.resolvedAt)}` : ''}
      </p>
      {lesson && (
        <p>
          <strong>Misconception:</strong> {lesson.explanation}
        </p>
      )}
      {!open && group.occurrences[0] && <pre className={code}>{group.occurrences[0].attempt.sql}</pre>}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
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
        <button className={plain} onClick={() => archive(repository, group.key, !group.archived)}>
          {group.archived ? 'Restore to notebook' : 'Archive'}
        </button>
      </p>
      <button className={link} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide submissions' : `Show submissions (${group.occurrences.length})`}
      </button>
      {open && (
        <ul className="space-y-4">
          {group.occurrences.slice(0, SHOWN).map((o) => (
            <Submission key={o.attempt.id} occurrence={o} />
          ))}
          {group.occurrences.length > SHOWN && <li className={muted}>Older submissions are kept but not listed.</li>}
        </ul>
      )}
    </article>
  );
}

/** Student SQL and values are rendered as text only. */
function Submission({ occurrence: { attempt, exercise } }: { occurrence: Occurrence }) {
  const label = (id: string) => exercise.datasets.find((d) => d.id === id)?.label ?? id;
  // As on the exercise page: a data-specific cause makes sense only if some data was handled correctly.
  const wrongShape = attempt.diff?.some((d) => d.type === 'column_count' || d.type === 'column_names');
  const cause = attempt.passed > 0 && !wrongShape ? exercise.datasets.find((d) => attempt.failed?.includes(d.id) && d.hint)?.hint : undefined;
  return (
    <li className="space-y-1" data-testid="submission">
      <p>
        <Link className={link} href={`/exercise/${exercise.id}/`}>
          {exercise.title}
        </Link>{' '}
        · {date(attempt.at)} · wrong result
      </p>
      <pre className={code}>{attempt.sql}</pre>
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
