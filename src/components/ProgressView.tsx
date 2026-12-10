'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { AREAS, areaOfConcept as CONCEPT_AREA, conceptsOf, CONCEPTS, SKILL_NAMES } from '../content/curriculum';
import { conceptEvidence } from '../learning/concepts';
import { RULES } from '../learning/config';
import { records, skills, type Skill } from '../learning/evidence';
import { CONCEPT_LABELS, date, SKILL_LABELS } from './labels';
import { useNow, useProgress } from './providers';
import { card, link, muted, rule } from './ui';

const title = (id: string) => CONTENT.exercises.find((e) => e.id === id)!.title;
const hours = RULES.reviewDelayMs / 3_600_000;

function explain(s: Skill): string {
  switch (s.state) {
    case 'not_assessed':
      return 'Nothing has been attempted yet.';
    case 'learning':
      return 'You have read or opened material but not submitted an answer.';
    case 'practising':
      return `${s.counted.length} of ${RULES.independentSolvesNeeded} unaided solves needed for the mastery challenge.`;
    case 'needs_reinforcement':
      return 'Recent attempts showed a gap. The recommended activities address it; afterwards your earlier evidence still counts.';
    case 'eligible':
      return s.masteryLeft.length
        ? 'You can take an unfamiliar mastery challenge.'
        : 'Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept; repeating a problem is practice, not new proof.';
    case 'provisional':
      return `You passed a mastery challenge on ${date(s.provisionalAt!)}. A retention check opens ${date(s.reviewDueAt!)}.`;
    case 'revision_due':
      return s.reviewLeft.length
        ? 'A retention check is ready.'
        : 'Every retention check here has been used, so retention cannot be tested again yet. Your provisional mastery is kept.';
    case 'mastered':
      return `You solved an unfamiliar problem again on ${date(s.masteredAt!)}, at least ${hours} hours after provisional mastery.`;
  }
}

export default function ProgressView() {
  const { events } = useProgress();
  const now = useNow();
  const all = skills(CONTENT, events, now);
  const map = records(CONTENT, events);
  const concepts = conceptEvidence(CONTENT, events, map, all);
  const attempts = events.flatMap((e) => (e.type === 'attempt' ? [e] : [])).sort((a, b) => b.at - a.at).slice(0, 10);

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-5 p-4 text-sm md:p-6">
      <div>
        <h2 className="font-heading text-xl font-bold tracking-tight md:text-2xl">Progress</h2>
        <p className={muted}>
          States follow fixed rules about what you solved without help. They are a study guide, not a scientific measure of ability.
        </p>
      </div>

      {AREAS.map((a) => {
        const s = all.find((x) => x.area === a.id)!;
        const assisted = [...map.values()].filter((r) => r.exercise.area === a.id && r.solvedAt !== null && !r.solvedUnaided);
        return (
          <section key={a.id} aria-label={a.title} className={`${card} space-y-1 p-4`}>
            <h3 className="font-heading font-semibold">
              {a.title}: <span data-testid={`state-${a.id}`}>{SKILL_LABELS[s.state]}</span>
            </h3>
            <p>{explain(s)}</p>
            {s.exhausted === 'mastery' && s.state !== 'eligible' && (
              <p>Every mastery challenge here has been used, so no new one can be offered. Your evidence is kept and nothing needs resetting.</p>
            )}
            <p>Counted as independent: {s.counted.length ? s.counted.map(title).join(', ') : 'none yet'}.</p>
            <p>Solved with help (not counted): {assisted.length ? assisted.map((r) => r.exercise.title).join(', ') : 'none'}.</p>
            <p>
              Ideas shown without help: {s.covered.length ? s.covered.map((c) => CONCEPTS[c]).join(', ') : 'none yet'}.
              {s.missing.length > 0 && ` Still required: ${s.missing.map((c) => CONCEPTS[c]).join(', ')}.`}
            </p>
            <details data-testid={`concepts-${a.id}`}>
              <summary className="cursor-pointer font-medium">Evidence for each idea</summary>
              {(Object.keys(SKILL_NAMES) as (keyof typeof SKILL_NAMES)[]).map((skillId) => {
                const own = conceptsOf(skillId).filter((c) => CONCEPT_AREA(c) === a.id);
                return own.length ? (
                  <div key={skillId} className="mt-2">
                    <p className="font-medium">{SKILL_NAMES[skillId]}</p>
                    <ul className="list-disc pl-5">
                      {own.map((c) => (
                        <li key={c} data-testid={`concept-${c}`}>
                          {CONCEPTS[c]}: {CONCEPT_LABELS[concepts[c].status]}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })}
            </details>
            {s.reinforcement.map((r) => (
              <p key={r.key}>
                Reinforcing {r.concepts.map((c) => CONCEPTS[c]).join(', ')} after “{title(r.exerciseId)}”.
              </p>
            ))}
          </section>
        );
      })}

      <section aria-labelledby="recent" className={`border-t pt-3 ${rule}`}>
        <h3 id="recent" className="font-semibold">
          Recent submissions
        </h3>
        {attempts.length === 0 && <p className={muted}>None yet.</p>}
        <ul>
          {attempts.map((e) => (
            <li key={e.id}>
              {date(e.at)} ·{' '}
              <Link className={link} href={`/exercise/${e.exerciseId}/`}>
                {map.get(e.exerciseId)?.exercise.title ?? e.exerciseId}
              </Link>{' '}
              · {e.verdict.replaceAll('_', ' ')}
            </li>
          ))}
        </ul>
      </section>

      <p>
        <Link className={link} href="/settings/">
          Back up, restore or reset your data in Settings
        </Link>
      </p>
    </div>
  );
}
