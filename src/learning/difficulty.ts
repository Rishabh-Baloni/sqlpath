import type { Exercise } from '../content/types';

const LEVEL = { easy: 0, medium: 1, hard: 2 };

/**
 * Ordering of problems by challenge. The authored level (a judgement about
 * reasoning and edge cases) dominates; within it, more concepts and more tables
 * rank higher. Query length plays no part.
 */
export const rank = (e: Exercise) => LEVEL[e.difficulty] * 100 + e.concepts.length * 10 + e.tables.length;
