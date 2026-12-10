/** What to revise and with which problem: scheduled skills and recurring mistakes. */
import { area as areaOf, CONCEPT_INFO, REQUIRES, SKILL_NAMES, type AreaId, type ConceptId } from '../content/curriculum';
import type { Exercise, SkillId } from '../content/types';
import { MINUTES } from './config';
import { rank } from './difficulty';
import type { Content, ExerciseRecord } from './evidence';
import type { LearningEvent } from './events';
import { needsAttention, type MistakeGroup } from './mistakes';
import type { Activity } from './recommend';
import { DAY, effectiveDue, type Schedule } from './schedule';

/** How much a success on this problem would show. */
export type Freshness = 'unseen' | 'attempted' | 'independent' | 'assisted' | 'revealed';

const FRESHNESS_ORDER: Record<Freshness, number> = { unseen: 0, attempted: 1, independent: 2, assisted: 3, revealed: 4 };

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  unseen: 'A problem you have not seen',
  attempted: 'Tried before, not yet solved',
  independent: 'Solved before without help: practises recall',
  assisted: 'Solved before with help: practice',
  revealed: 'You have seen its solution: practice only',
};

export function freshness(r: ExerciseRecord): Freshness {
  if (r.solutionSeen) return 'revealed';
  if (r.solvedAt !== null) return r.solvedUnaided ? 'independent' : 'assisted';
  return r.opened || r.start || r.submissions || r.hintLevel ? 'attempted' : 'unseen';
}

/** Reserved challenges join general revision only after they have been used as such. */
const inPool = (r: ExerciseRecord) =>
  r.exercise.role === 'guided' || r.exercise.role === 'independent' ||
  ((r.exercise.role === 'mastery' || r.exercise.role === 'review') && r.assessedAt !== null);

/**
 * The best problem for some concepts: implicated ones first, then the freshest,
 * then one that also covers other due work. Anything tried in the last day is
 * left alone, because remembering this morning's answer is not retrieval.
 */
export function pickProblem(
  records: Map<string, ExerciseRecord>,
  concepts: ConceptId[],
  now: number,
  options: { weak?: ConceptId[]; also?: ConceptId[]; exclude?: Set<string> } = {},
): ExerciseRecord | undefined {
  const { weak = [], also = [], exclude } = options;
  const hits = (r: ExerciseRecord, list: ConceptId[]) => r.exercise.concepts.filter((c) => list.includes(c)).length;
  const last = (r: ExerciseRecord) => r.lastAt ?? 0;
  return [...records.values()]
    .filter((r) => inPool(r) && hits(r, concepts) > 0 && !exclude?.has(r.exercise.id) && !(last(r) > now - DAY))
    .sort((a, b) =>
      Number(hits(b, weak) > 0) - Number(hits(a, weak) > 0) ||
      FRESHNESS_ORDER[freshness(a)] - FRESHNESS_ORDER[freshness(b)] ||
      hits(b, also) - hits(a, also) ||
      Number(a.exercise.role === 'guided') - Number(b.exercise.role === 'guided') ||
      last(a) - last(b) ||
      rank(a.exercise) - rank(b.exercise),
    )[0];
}

export interface RevisionItem {
  skill: SkillId;
  area: AreaId;
  schedule: Schedule;
  /** The date to act on, after the deadline and recurring mistakes. */
  dueAt: number;
  status: 'overdue' | 'due' | 'upcoming';
  why: string;
  /** Null only when upcoming; due work always has something to do. */
  activity: Activity | null;
  freshness: Freshness | null;
}

const days = (ms: number) => Math.max(1, Math.round(ms / DAY));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const exerciseHref = (r: ExerciseRecord, seen: boolean) => `/exercise/${r.exercise.id}/${seen ? '#revise' : ''}`;

/** An activity on a problem. Unseen ones are not named after what they test. */
function problem(key: string, r: ExerciseRecord, reason: string, areaId: AreaId): Activity {
  const state = freshness(r);
  const seen = state !== 'unseen' && state !== 'attempted';
  return {
    key,
    kind: seen ? 'revise' : r.exercise.role === 'guided' ? 'guided' : 'independent',
    areaId,
    exerciseId: r.exercise.id,
    title: seen ? `Revise: ${r.exercise.title}` : `Review: ${areaOf(areaId).title}`,
    reason: `${reason} ${FRESHNESS_LABEL[state]}.`,
    minutes: seen ? MINUTES.revise : MINUTES[r.exercise.difficulty],
    href: exerciseHref(r, seen),
  };
}

function lesson(key: string, content: Content, unitId: string, stage: 'demo' | 'mistakes', title: string, reason: string, mistakeId?: string): Activity {
  const unit = content.units.find((u) => u.id === unitId)!;
  return {
    key, kind: 'reinforce', areaId: unit.area, unitId, stage, title: `${title}: ${unit.title}`, reason, minutes: MINUTES.reinforce,
    href: `/learn/${unitId}/#${stage}${mistakeId ? `:${mistakeId}` : ''}`,
  };
}

export function revisionItems(
  content: Content,
  records: Map<string, ExerciseRecord>,
  schedules: Schedule[],
  groups: MistakeGroup[],
  deadline: string | null,
  now: number,
): RevisionItem[] {
  const recurringAt = (skill: SkillId) => {
    const times = groups.filter((g) => needsAttention(g) && g.concept && CONCEPT_INFO[g.concept].skill === skill).map((g) => g.lastAt);
    return times.length ? Math.max(...times) : null;
  };
  const withDue = schedules
    .map((schedule) => ({ schedule, dueAt: effectiveDue(schedule, deadline, now, recurringAt(schedule.skill)) }))
    .sort((a, b) => a.dueAt - b.dueAt || a.schedule.skill.localeCompare(b.schedule.skill));
  const conceptsOfSkill = (skill: SkillId) =>
    (Object.keys(CONCEPT_INFO) as ConceptId[]).filter((c) => CONCEPT_INFO[c].skill === skill);
  const dueConcepts = withDue.filter((x) => x.dueAt <= now).flatMap((x) => conceptsOfSkill(x.schedule.skill));
  const used = new Set<string>();

  return withDue.map(({ schedule, dueAt }) => {
    const { skill, area, lastAt, weak } = schedule;
    const status = dueAt > now ? 'upcoming' : now - dueAt >= DAY ? 'overdue' : 'due';
    const why = [
      `Last checked ${plural(days(now - lastAt), 'day')} ago.`,
      weak.length ? 'The last review was not passed.' : '',
      dueAt < schedule.dueAt ? ((recurringAt(skill) ?? 0) > lastAt ? 'Brought forward by a recurring mistake.' : 'Brought forward because your date is near.') : '',
    ].filter(Boolean).join(' ');
    const item: RevisionItem = { skill, area, schedule, dueAt, status, why, activity: null, freshness: null };
    if (status === 'upcoming') return item;

    const key = `revision:${skill}`;
    const found = pickProblem(records, conceptsOfSkill(skill), now, { weak, also: dueConcepts, exclude: used });
    if (found) {
      used.add(found.exercise.id);
      item.activity = problem(key, found, why, area);
      item.freshness = freshness(found);
    } else {
      // Nothing suitable is left today: a worked example, never a reset of history.
      const unit = content.units.find((u) => u.concepts.some((c) => (weak.length ? weak : conceptsOfSkill(skill)).includes(c)))!;
      item.activity = lesson(key, content, unit.id, 'demo', 'Worked example', `${why} No other problem suits a review today, so go through the example and explain each step to yourself.`);
    }
    item.activity.title = item.activity.kind === 'revise' || item.activity.unitId ? item.activity.title : `Review: ${SKILL_NAMES[skill]}`;
    return item;
  });
}

/**
 * The next thing to do about a recurring mistake. Each step is offered once per
 * occurrence, and a mistake that returns after teaching gets a different
 * explanation. Null once every kind of help has been tried.
 */
export function mistakeStep(content: Content, events: LearningEvent[], records: Map<string, ExerciseRecord>, group: MistakeGroup): Activity | null {
  const { concept, unitId, lastAt } = group;
  if (!concept || !unitId) return null;
  const key = (stage: string) => `mistake:${group.key.slice(0, 40)}:${stage}`;
  const observed = group.recurrences
    ? `"${group.title}" came back after you had solved a problem without it.`
    : `"${group.title}" showed up in ${group.exercises.length} different problems.`;
  const meaning = group.certainty === 'likely' ? 'This is a likely reading of the results, not a certain one.' : 'The submitted SQL shows this directly.';
  const done = (a: Activity): Activity => ({ ...a, observed, meaning });

  const visits = events.flatMap((e) => (e.type === 'lesson' && e.unitId === unitId && e.stage !== 'idea' ? [e.at] : []));
  const reviewed = visits.some((at) => at > lastAt);
  if (!reviewed) {
    const taughtBefore = events.some((e) => e.type === 'lesson' && e.unitId === unitId && e.stage !== 'idea');
    return done(
      taughtBefore
        ? lesson(key('demo'), content, unitId, 'demo', 'A different look', 'The lesson came before this mistake, so step through the worked example instead of rereading.')
        : lesson(key('lesson'), content, unitId, 'mistakes', 'Review a mistake', `See "${group.title}" next to the corrected query.`, group.mistakeId),
    );
  }

  const relevant = [...records.values()].filter((r) => r.exercise.concepts.includes(concept) && !group.exercises.includes(r.exercise.id));
  const guided = relevant.filter((r) => r.exercise.role === 'guided');
  const guidedDone = guided.some((r) => (r.solvedAt ?? 0) > lastAt);
  const nextGuided = guided.find((r) => r.solvedAt === null && !r.revealed);
  if (!guidedDone && nextGuided) {
    return done(problem(key('guided'), nextGuided, 'Try a different problem with help available.', nextGuided.exercise.area!));
  }
  const independent = relevant
    .filter((r) => r.exercise.role === 'independent' && freshness(r) === 'unseen')
    .sort((a, b) => rank(a.exercise) - rank(b.exercise))[0];
  if (independent) {
    return done(problem(key('independent'), independent, 'Solve a different one on your own.', independent.exercise.area!));
  }
  const before = (REQUIRES[concept] ?? []).map((c) => CONCEPT_INFO[c].unit).find((id) => id !== unitId);
  if (before && !events.some((e) => e.type === 'lesson' && e.unitId === before && e.at > lastAt)) {
    return done(lesson(key('earlier'), content, before, 'demo', 'Step back', 'This builds on an earlier idea; check that one first.'));
  }
  return null;
}

/** Exercises a student may practise to show a mistake is gone, for the notebook. */
export function relatedProblems(records: Map<string, ExerciseRecord>, group: MistakeGroup): { guided?: Exercise; independent?: Exercise } {
  const own = group.occurrences[0].exercise;
  const concepts = group.concept ? [group.concept] : own.concepts;
  const candidates = [...records.values()].filter(
    (r) => r.exercise.area === group.area && r.exercise.concepts.some((c) => concepts.includes(c)) && !group.exercises.includes(r.exercise.id),
  );
  const best = (role: 'guided' | 'independent') =>
    candidates
      .filter((r) => r.exercise.role === role)
      .sort((a, b) => FRESHNESS_ORDER[freshness(a)] - FRESHNESS_ORDER[freshness(b)] || rank(a.exercise) - rank(b.exercise))[0]?.exercise;
  return { guided: best('guided'), independent: best('independent') };
}
