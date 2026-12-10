/** Simple per-concept evidence. Formal mastery stays at area level. */
import { CONCEPT_INFO, type ConceptId } from '../content/curriculum';
import { used, type Content, type ExerciseRecord, type Skill } from './evidence';
import { demonstrates } from './demonstrates';
import type { LearningEvent } from './events';

export type ConceptStatus = 'not_assessed' | 'limited' | 'demonstrated' | 'strong' | 'needs_reinforcement';

export interface ConceptEvidence {
  status: ConceptStatus;
  /** Different kinds of problem solved without help that required it. */
  families: string[];
  assisted: number;
  /** A diagnostic question on it was missed and nothing has shown it since. */
  gap: boolean;
}

// Choosing columns is part of every query, so any area problem requires it.
const everyQuery = (concepts: readonly ConceptId[]): ConceptId[] => (concepts.length ? [...new Set<ConceptId>(['select', ...concepts])] : []);

/**
 * Attribution: an unaided accepted answer counts for the concepts the exercise
 * requires, once per question family; a concept that names a construct also needs
 * the query to use it (see demonstrates.ts). Assisted work, optional concepts and
 * recognition-style diagnostic answers are only "limited" evidence.
 */
export function conceptEvidence(
  content: Content,
  events: LearningEvent[],
  map: Map<string, ExerciseRecord>,
  skills: Skill[],
): Record<ConceptId, ConceptEvidence> {
  const result = Object.fromEntries(
    Object.keys(CONCEPT_INFO).map((id) => [id, { families: new Set<string>(), assisted: 0, touched: false, missed: false }]),
  ) as Record<ConceptId, { families: Set<string>; assisted: number; touched: boolean; missed: boolean }>;

  for (const r of map.values()) {
    const { concepts, optional = [], family = r.exercise.id } = r.exercise;
    for (const c of everyQuery(concepts)) {
      if (r.solvedAt !== null && r.solvedUnaided) {
        // Solved another way: the problem counts, the particular technique does not.
        if (used(r, c)) result[c].families.add(family);
        else result[c].touched = true;
      } else if (r.solvedAt !== null) result[c].assisted++;
      else if (r.submissions) result[c].touched = true;
    }
    for (const c of optional) {
      if (r.solution && c === 'ranges' && demonstrates(c, r.solution)) result[c].touched = true;
    }
  }
  for (const event of events) {
    // Answering a question about an idea is not the same as writing the query.
    if (event.type === 'quiz') {
      const concept = content.quiz?.find((q) => q.id === event.itemId)?.concept;
      if (concept) result[concept].touched = true;
    }
    if (event.type !== 'diagnostic') continue;
    const item = content.diagnostic.find((d) => d.id === event.itemId);
    for (const c of item?.format === 'write' && event.correct ? everyQuery(item.concepts) : item?.concepts ?? []) {
      if (!event.correct) result[c].missed = true;
      else if (item!.format === 'write') result[c].families.add('diagnostic');
      else result[c].touched = true;
    }
  }

  const weak = new Set(skills.flatMap((s) => s.reinforcement.flatMap((r) => (r.uncertain ? [] : r.concepts))));
  return Object.fromEntries(
    (Object.keys(result) as ConceptId[]).map((id) => {
      const { families, assisted, touched, missed } = result[id];
      const status: ConceptStatus = weak.has(id)
        ? 'needs_reinforcement'
        : families.size >= 2 ? 'strong'
        : families.size === 1 ? 'demonstrated'
        : assisted || touched || missed ? 'limited'
        : 'not_assessed';
      return [id, { status, families: [...families], assisted, gap: missed && !families.size }];
    }),
  ) as Record<ConceptId, ConceptEvidence>;
}

export const shown = (e: ConceptEvidence) => e.status === 'demonstrated' || e.status === 'strong';
