import { areaOfConcept, REQUIRES, type ConceptId } from '../content/curriculum';
import type { Exercise, Unit } from '../content/types';

/** Concepts a problem leans on, including grouping or summaries its solution plainly needs. */
export function conceptsNeeded(exercise: Exercise): ConceptId[] {
  const extra: ConceptId[] = [];
  if (/\bgroup\s+by\b/i.test(exercise.reference)) extra.push('grouping');
  if (/\b(count|sum|avg|min|max)\s*\(/i.test(exercise.reference)) extra.push('aggregates');
  return [...new Set([...exercise.concepts, ...extra])];
}

/** Ideas from another area that a problem needs and the student has not yet shown. */
export function missingFromElsewhere(exercise: Exercise, known: (c: ConceptId) => boolean): ConceptId[] {
  return conceptsNeeded(exercise).filter((c) => exercise.area && areaOfConcept(c) !== exercise.area && !known(c));
}

/** Direct prerequisites of a lesson's ideas that it does not teach itself. */
export const unitNeeds = (unit: Unit): ConceptId[] => [
  ...new Set(unit.concepts.flatMap((c) => REQUIRES[c] ?? []).filter((c) => !unit.concepts.includes(c) && c !== 'select')),
];
