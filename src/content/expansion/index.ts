import type { Exercise } from '../types';
import { CTE_EXERCISES, CTE_UNITS } from './ctes';
import { EXPRESSION_EXERCISES, EXPRESSION_UNITS } from './expressions';
import { FAILURES } from './failures';
import { INTERVIEW_EXERCISES } from './interview';
import { MORE_EXERCISES } from './more';
import { PATTERN_EXERCISES, PATTERN_UNITS } from './patterns';
import { RELATION_EXERCISES, RELATION_UNITS } from './relations';
import { SUBQUERY_EXERCISES, SUBQUERY_UNITS } from './subqueries';
import { WINDOW_EXERCISES, WINDOW_UNITS } from './windows';

const AUTHORED = [...EXPRESSION_EXERCISES, ...RELATION_EXERCISES, ...SUBQUERY_EXERCISES, ...CTE_EXERCISES, ...WINDOW_EXERCISES, ...PATTERN_EXERCISES, ...MORE_EXERCISES, ...INTERVIEW_EXERCISES];
export const EXPANSION_EXERCISES: Exercise[] = AUTHORED.map((e) =>
  FAILURES[e.id] ? { ...e, datasets: e.datasets.map((d, i) => ({ ...d, hint: FAILURES[e.id][i] })) as Exercise['datasets'] } : e,
);
export const EXPANSION_UNITS = [...EXPRESSION_UNITS, ...RELATION_UNITS, ...SUBQUERY_UNITS, ...CTE_UNITS, ...WINDOW_UNITS, ...PATTERN_UNITS];
