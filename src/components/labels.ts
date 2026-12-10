import type { Outcome } from '../learning/schedule';
import type { MistakeStatus } from '../learning/mistakes';
import type { Certainty } from '../learning/taxonomy';
import type { ConceptStatus } from '../learning/concepts';
import type { SkillState, UnitStatus } from '../learning/evidence';

export const CONCEPT_LABELS: Record<ConceptStatus, string> = {
  not_assessed: 'Not assessed',
  limited: 'Limited evidence',
  demonstrated: 'Demonstrated understanding',
  strong: 'Strong independent evidence',
  needs_reinforcement: 'Needs reinforcement',
};

export const SKILL_LABELS: Record<SkillState, string> = {
  not_assessed: 'Not assessed',
  learning: 'Learning',
  practising: 'Practising',
  needs_reinforcement: 'Needs reinforcement',
  eligible: 'Mastery challenge available',
  provisional: 'Provisionally mastered',
  revision_due: 'Revision due',
  mastered: 'Mastered',
};

export const UNIT_LABELS: Record<UnitStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  practice: 'Practice recommended',
  done: 'Practice completed',
  reinforce: 'Reinforcement needed',
};

export const date = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const LEVELS = { easy: 'Beginner', medium: 'Intermediate', hard: 'Advanced' } as const;

export const OUTCOME_LABELS: Record<Outcome, string> = {
  verified: 'Recalled on a problem you had not seen',
  recalled: 'Recalled on a problem you had met before',
  assisted: 'Completed with help',
  failed: 'Not recalled this time',
};

export const MISTAKE_STATUS_LABELS: Record<MistakeStatus, string> = {
  new: 'New',
  recurring: 'Recurring',
  reinforcing: 'Being reinforced',
  improved: 'Improvement shown',
  resolved: 'Resolved by independent work',
  recurred: 'Came back',
};

export const CERTAINTY_LABELS: Record<Certainty, string> = {
  identified: 'Seen in your SQL',
  likely: 'Likely pattern',
  uncertain: 'Cause not identified',
};
