import type { Outcome } from '../learning/schedule';
import type { MistakeStatus } from '../learning/mistakes';
import type { Certainty } from '../learning/taxonomy';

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
