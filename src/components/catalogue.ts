import { EXERCISES } from '../content';

/** Exercises that can be opened freely. Reserved challenges stay unseen until the application assigns them. */
export const OPEN = EXERCISES.filter((e) => e.role !== 'mastery' && e.role !== 'review' && e.role !== 'interview');
