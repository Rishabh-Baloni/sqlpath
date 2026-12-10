/** What a failed submission can reasonably be said to indicate. */
import type { ConceptId } from '../content/curriculum';
import type { Exercise, Unit } from '../content/types';
import type { ResultDiff } from './events';
import { classify } from './taxonomy';

export interface WrongAnswer {
  at: number;
  /** Failing dataset ids; unknown for Phase 2 history. */
  failed?: string[];
  sql: string;
  diff?: ResultDiff[];
}

/**
 * Concepts most often checked by the data that failed. Empty means the result
 * cannot narrow it down: nothing passed, or every concept is equally implicated.
 */
export function suspects(exercise: Exercise, failed: string[] | undefined): ConceptId[] {
  if (!failed?.length || failed.length >= exercise.datasets.length) return [];
  const weight = new Map<ConceptId, number>();
  for (const d of exercise.datasets) {
    if (failed.includes(d.id)) for (const c of d.checks ?? []) weight.set(c, (weight.get(c) ?? 0) + 1);
  }
  const most = Math.max(0, ...weight.values());
  const result = [...weight].filter(([, w]) => w === most).map(([c]) => c);
  return result.length < exercise.concepts.length ? result : [];
}

export interface Diagnosis {
  concepts: ConceptId[];
  /** True when the evidence cannot single anything out, so a broad review is suggested. */
  uncertain: boolean;
  mistakeId?: string;
}

export function diagnose(exercise: Exercise, wrong: WrongAnswer[], units: Unit[]): Diagnosis {
  const informative = wrong.map((w) => suspects(exercise, w.failed)).filter((s) => s.length);
  const counts = new Map<ConceptId, number>();
  for (const list of informative) for (const c of list) counts.set(c, (counts.get(c) ?? 0) + 1);
  const needed = Math.ceil(informative.length / 2);
  const concepts = [...counts].filter(([, n]) => n >= needed).map(([c]) => c);

  const mistakes = new Map<string, number>();
  for (const w of wrong) {
    const { mistakeId } = classify(exercise, units, w);
    if (mistakeId) mistakes.set(mistakeId, (mistakes.get(mistakeId) ?? 0) + 1);
  }
  // Name a mistake only when at least half of the wrong answers point to it.
  const top = [...mistakes].sort((a, b) => b[1] - a[1])[0];
  const mistakeId = top && top[1] * 2 >= wrong.length ? top[0] : undefined;

  return concepts.length && concepts.length < exercise.concepts.length
    ? { concepts, uncertain: false, mistakeId }
    : { concepts: exercise.concepts, uncertain: true, mistakeId };
}
