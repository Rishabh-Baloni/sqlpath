/** Tunable teaching rules. These are sensible starting values, not validated science. */
export const RULES = {
  /** Distinct problems solved without help before the mastery challenge opens. */
  independentSolvesNeeded: 3,
  /** At most this many of them may be guided problems while independent ones remain. */
  guidedCounted: 1,
  /** Wrong answers on one practice problem before a hint is suggested. */
  suggestHintAfter: 2,
  /** Wrong answers on one practice problem before reinforcement starts. */
  struggleAfter: 3,
  /** Wrong answers allowed on a mastery or review challenge. */
  assessmentTries: 3,
  reviewDelayMs: 24 * 60 * 60 * 1000,
  /** Wrong answers pointing at one concept, across at least two problems, before reinforcement starts. */
  conceptStruggle: 3,
  /** A deadline this many days away or nearer changes what is put first. */
  closeDeadlineDays: 7,
  /** Absence after which a plan begins with revision. */
  longAbsenceDays: 7,
  /** Work on one problem within this long counts as a single sitting. */
  sittingMs: 12 * 60 * 60 * 1000,
} as const;

/** Days until the next review, by step. Proposed heuristics, not validated optima. */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30, 60];
/** Interval steps used between formal area checks, after the first, second and third pass. */
export const FORMAL_STEPS = [2, 4, 5];

/** Rough planning estimates, not promises. */
export const MINUTES = {
  lesson: 10, continue_lesson: 7, reinforce: 5, guided: 7, easy: 7, medium: 10, hard: 15,
  mastery: 15, review: 10, revise: 5, mistakes: 5, diagnostic: 15,
} as const;
