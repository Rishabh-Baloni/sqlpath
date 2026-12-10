/**
 * Spaced revision. One schedule per tracked skill (seven in all), derived from
 * the history on every view: nothing is stored, so there is only ever one due
 * date per objective and no background job.
 *
 * Intervals run from the review that set them, in elapsed time, so time zones
 * and daylight saving do not move them. The values are teaching heuristics.
 */
import { areaOfConcept, CONCEPT_INFO, type AreaId, type ConceptId } from '../content/curriculum';
import type { SkillId } from '../content/types';
import { suspects } from './attribution';
import { INTERVAL_DAYS, RULES } from './config';
import { order, type Content } from './evidence';
import type { LearningEvent } from './events';
import { addDays, startOfDay } from './preferences';

export const DAY = 86_400_000;

/**
 * verified: an unseen problem solved without help.
 * recalled: a problem met before, solved again without help (practice retention).
 * assisted: solved with help now, or with a solution that had been seen.
 * failed:   several wrong results in one sitting.
 */
export type Outcome = 'verified' | 'recalled' | 'assisted' | 'failed';

export interface Review {
  at: number;
  exerciseId: string;
  outcome: Outcome;
  /** A reserved retention check that could count. */
  formal: boolean;
  /** Interval step after this review. */
  level: number;
  nextDue: number;
}

export interface Schedule {
  skill: SkillId;
  area: AreaId;
  startedAt: number;
  /** Position in INTERVAL_DAYS. */
  level: number;
  /** The review (or first success) the current date counts from. */
  lastAt: number;
  dueAt: number;
  /** Concepts implicated by the latest failure, until a later success. */
  weak: ConceptId[];
  history: Review[];
}

const interval = (level: number) => INTERVAL_DAYS[Math.max(0, Math.min(level, INTERVAL_DAYS.length - 1))] * DAY;

interface Sitting {
  last: number;
  wrong: number;
  helped: boolean;
  /** An outcome has been decided; nothing more from this sitting counts. */
  closed: boolean;
  seenBefore: boolean;
  solutionBefore: boolean;
  failed: string[];
}

const skillsOf = (concepts: readonly ConceptId[]) => [...new Set(concepts.map((c) => CONCEPT_INFO[c].skill as SkillId))];

export function schedules(content: Content, events: LearningEvent[]): Schedule[] {
  const exercises = new Map(content.exercises.map((e) => [e.id, e]));
  const map = new Map<SkillId, Schedule>();
  const seen = new Set<string>();
  const revealed = new Set<string>();
  const sittings = new Map<string, Sitting>();
  const formal = new Set<string>();

  const apply = (skill: SkillId, outcome: Outcome, at: number, exerciseId: string, isFormal: boolean, weak: ConceptId[], certain: boolean) => {
    const current = map.get(skill);
    const success = outcome === 'verified' || outcome === 'recalled';
    if (!current) {
      // A schedule begins only once something has been shown without help.
      if (!success) return;
      const first: Schedule = {
        skill, area: areaOfConcept(weak[0]), startedAt: at, level: 0, lastAt: at, dueAt: at + interval(0), weak: [], history: [],
      };
      map.set(skill, first);
      return;
    }
    const due = at >= current.dueAt;
    // Extra practice before the date neither lengthens nor shortens the interval.
    if (!due && outcome !== 'failed') return;

    let { level, dueAt } = current;
    if (success) {
      level = Math.min(level + 1, INTERVAL_DAYS.length - 1);
      dueAt = at + interval(level);
      current.weak = [];
    } else if (outcome === 'assisted') {
      dueAt = at + interval(level - 1);
    } else if (certain) {
      level = Math.max(0, level - 2);
      dueAt = at + interval(0);
      current.weak = weak;
    } else {
      // One unclear failure brings the check forward without lowering the level.
      dueAt = Math.min(dueAt, at + interval(0));
    }
    Object.assign(current, { level, dueAt, lastAt: at });
    current.history.push({ at, exerciseId, outcome, formal: isFormal, level, nextDue: dueAt });
  };

  const ordered = [...events].sort((a, b) => a.at - b.at || order(a) - order(b) || a.id.localeCompare(b.id));
  for (const event of ordered) {
    if (!('exerciseId' in event)) continue;
    const exercise = exercises.get(event.exerciseId);
    if (!exercise || !exercise.concepts.length) continue;
    const id = exercise.id;
    if (event.type === 'start') {
      if (event.purpose === 'review') formal.add(id);
      continue;
    }
    if (event.type === 'open') continue;
    if (event.type === 'attempt' && event.version !== exercise.version) {
      seen.add(id);
      continue;
    }

    let sitting = sittings.get(id);
    if (!sitting || event.at - sitting.last > RULES.sittingMs) {
      sitting = { last: event.at, wrong: 0, helped: false, closed: false, seenBefore: seen.has(id), solutionBefore: revealed.has(id), failed: [] };
      sittings.set(id, sitting);
    }
    sitting.last = event.at;
    seen.add(id);

    const record = (outcome: Outcome, weak: ConceptId[], certain = true) => {
      sitting.closed = true;
      for (const skill of skillsOf(weak)) {
        apply(skill, outcome, event.at, id, formal.has(id), weak.filter((c) => CONCEPT_INFO[c].skill === skill), certain);
      }
    };

    if (event.type === 'hint') sitting.helped = true;
    else if (event.type === 'reveal') {
      revealed.add(id);
      sitting.helped = true;
      if (!sitting.closed) record('assisted', exercise.concepts);
    } else if (event.type === 'attempt' && !sitting.closed) {
      if (event.verdict === 'wrong_answer') {
        sitting.wrong++;
        sitting.failed = event.failed ?? [];
        if (sitting.wrong >= RULES.assessmentTries) {
          const likely = suspects(exercise, event.failed);
          record('failed', likely.length ? likely : exercise.concepts, likely.length > 0);
          // A due review that was not passed is never silently lost: other skills
          // it was checking get an unclear failure, which lowers nothing.
          const blamed = skillsOf(likely.length ? likely : exercise.concepts);
          for (const skill of skillsOf(exercise.concepts)) {
            if (!blamed.includes(skill) && event.at >= (map.get(skill)?.dueAt ?? Infinity)) {
              apply(skill, 'failed', event.at, id, formal.has(id), [], false);
            }
          }
        }
      } else if (event.verdict === 'accepted') {
        record(
          sitting.helped || sitting.solutionBefore ? 'assisted' : sitting.seenBefore ? 'recalled' : 'verified',
          exercise.concepts,
        );
      }
      // Queries that did not run say nothing about retention.
    }
  }
  return [...map.values()].sort((a, b) => a.dueAt - b.dueAt || a.skill.localeCompare(b.skill));
}

/**
 * The date to act on. A coming interview pulls later reviews forward to the day
 * before it (never sooner than a day after the last review), and a mistake that
 * has recurred since then brings the check to the following day.
 */
export function effectiveDue(s: Schedule, deadline: string | null, now: number, mistakeAt: number | null = null): number {
  let due = s.dueAt;
  if (deadline) {
    const dayBefore = startOfDay(addDays(startOfDay(deadline), -1));
    if (startOfDay(deadline) >= now && due > dayBefore) due = Math.max(s.lastAt + DAY, dayBefore);
  }
  if (mistakeAt !== null && mistakeAt > s.lastAt) due = Math.min(due, mistakeAt + DAY);
  return due;
}
