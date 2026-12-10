/** Reduces an evaluation report to the small summary kept with an attempt. */
import type { Cell } from '../engine/types';
import type { EvaluationReport } from '../grading/evaluate';
import type { Exercise } from '../content/types';
import { ids, MAX_DIFF_ROWS, MAX_DIFF_TEXT, MAX_DIFFS, MAX_STORED_SQL, type LearningEvent, type ResultDiff, type Verdict } from './events';

const cell = (c: Cell) =>
  c === null ? 'NULL' : typeof c === 'string' ? `'${c}'` : c instanceof Uint8Array ? `blob of ${c.length} bytes` : String(c);
const row = (r: Cell[]) => `(${r.map(cell).join(', ')})`.slice(0, MAX_DIFF_TEXT);

export function summarise(report: EvaluationReport): ResultDiff[] {
  return report.datasets
    .flatMap((d): ResultDiff[] => {
      const m = d.mismatch;
      if (!m) return [];
      return [{
        dataset: d.datasetId,
        type: m.type,
        expected: d.expectedRowCount,
        actual: d.actualRowCount ?? 0,
        missing: m.type === 'rows' ? m.missing.slice(0, MAX_DIFF_ROWS).map(row) : [],
        extra: m.type === 'rows' ? m.extra.slice(0, MAX_DIFF_ROWS).map(row) : [],
      }];
    })
    .slice(0, MAX_DIFFS);
}

/** The history record of a graded submission. Not for cancelled runs or application faults. */
export function attemptEvent(exercise: Exercise, report: EvaluationReport, at: number, again = ''): LearningEvent {
  const failed = report.datasets.filter((d) => d.verdict !== 'accepted');
  return {
    id: ids.attempt(exercise.id, exercise.version, report.sql, report.verdict as Verdict, again),
    type: 'attempt',
    at,
    exerciseId: exercise.id,
    version: exercise.version,
    sql: report.sql.slice(0, MAX_STORED_SQL),
    verdict: report.verdict as Verdict,
    passed: report.passed,
    total: report.total,
    failedTags: [...new Set(failed.flatMap((d) => d.tags))],
    failed: failed.map((d) => d.datasetId),
    ...(report.verdict === 'wrong_answer' ? { diff: summarise(report) } : {}),
  };
}
