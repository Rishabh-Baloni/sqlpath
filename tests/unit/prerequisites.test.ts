import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { AREAS, areaOfConcept, REQUIRES, type ConceptId } from '../../src/content/curriculum';
import { missingFromElsewhere, unitNeeds } from '../../src/learning/prerequisites';

const unit = (id: string) => CONTENT.units.find((u) => u.id === id)!;
const exercise = (id: string) => CONTENT.exercises.find((e) => e.id === id)!;
const everything = (c: ConceptId): ConceptId[] => [...(REQUIRES[c] ?? []).flatMap((d) => [d, ...everything(d)])];

describe('concept prerequisites', () => {
  it('does not require aggregation for basic joins', () => {
    for (const c of ['keys', 'inner', 'outer', 'antijoin', 'onwhere', 'multitable', 'cardinality'] as ConceptId[]) {
      expect(everything(c).filter((d) => areaOfConcept(d) === 'aggregation')).toEqual([]);
    }
    expect(unitNeeds(unit('inner-join')).some((c) => areaOfConcept(c) === 'aggregation')).toBe(false);
  });

  it('does require counting and grouping to count correctly after a join', () => {
    expect(REQUIRES.dupcount).toEqual(expect.arrayContaining(['counting', 'grouping']));
  });

  it('never depends on an idea from a later area of the recommended sequence', () => {
    const position = (c: ConceptId) => AREAS.findIndex((a) => a.id === areaOfConcept(c));
    for (const [concept, needs] of Object.entries(REQUIRES)) {
      for (const d of needs!) expect(position(d)).toBeLessThanOrEqual(position(concept as ConceptId));
    }
  });

  it('flags only the ideas a particular problem leans on, and none once they are shown', () => {
    expect(missingFromElsewhere(exercise('g-join-inner'), () => false)).toEqual([]);
    expect(missingFromElsewhere(exercise('leftjoin-department-headcount'), () => false).length).toBeGreaterThan(0);
    expect(missingFromElsewhere(exercise('leftjoin-department-headcount'), () => true)).toEqual([]);
  });
});
