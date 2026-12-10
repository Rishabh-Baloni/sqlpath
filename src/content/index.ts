import { aboveAverage, ranking } from './exercises/advanced';
import { AGGREGATION } from './exercises/area-aggregation';
import { FILTERING } from './exercises/area-filtering';
import { JOINS } from './exercises/area-joins';
import { aggregation, having } from './exercises/aggregation';
import { ASSESSMENTS } from './exercises/assessments';
import { DIAGNOSTIC, LADDERS } from './diagnostic';
import { ADVANCED_DIAGNOSTIC } from './diagnosticAdvanced';
import { INTERVIEW_QUIZ } from './interviewQuiz';
import { withEvidence } from './evidence-map';
import { EXPANSION_EXERCISES, EXPANSION_UNITS } from './expansion';
import { filtering } from './exercises/filtering';
import { innerJoin, leftJoin } from './exercises/joins';
import { nulls } from './exercises/nulls';
import { QUIZ } from './theory';
import type { Exercise, Unit } from './types';
import { AGGREGATION_UNITS } from './units/aggregation';
import { FILTERING_UNITS } from './units/filtering';
import { JOIN_UNITS } from './units/joins';

const reserved = (e: Exercise) => e.role === 'mastery' || e.role === 'review' || e.role === 'interview';
const authored: Exercise[] = [
  filtering, nulls, aggregation, having, innerJoin, leftJoin, aboveAverage, ranking,
  ...FILTERING, ...AGGREGATION, ...JOINS, ...ASSESSMENTS,
].map(withEvidence);
// The expansion carries its own concept evidence.
authored.push(...EXPANSION_EXERCISES);

/** The first eight keep their Phase 1 order; reserved challenges come last, so practice numbering has no gaps. */
export const EXERCISES: Exercise[] = [...authored.filter((e) => !reserved(e)), ...authored.filter(reserved)];

export const UNITS: Unit[] = [...FILTERING_UNITS, ...AGGREGATION_UNITS, ...JOIN_UNITS, ...EXPANSION_UNITS];

export const CONTENT = { exercises: EXERCISES, units: UNITS, diagnostic: [...DIAGNOSTIC, ...ADVANCED_DIAGNOSTIC], ladders: LADDERS, quiz: [...QUIZ, ...INTERVIEW_QUIZ] };
