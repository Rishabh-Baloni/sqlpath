import type { Exercise } from '../content/types';
import type { Cell } from '../engine/types';
import type { EvaluationReport, Verdict } from '../grading/evaluate';
import { describeMismatch } from '../grading/feedback';
import { Icon } from './icons';
import { Chip } from './kit';

const VERDICTS: Record<Verdict, string> = {
  accepted: 'Accepted',
  wrong_answer: 'Wrong answer',
  syntax_error: 'Syntax error',
  execution_error: 'Execution error',
  time_limit: 'Time limit exceeded',
  result_limit: 'Result limit exceeded',
  cancelled: 'Cancelled',
  internal_error: 'Internal application error',
};

// Authored integers are numbers, so they are written without a decimal point here.
const show = (rows: Cell[][]) =>
  rows
    .slice(0, 3)
    .map((row) => `(${row.map((c) => (c === null ? 'NULL' : typeof c === 'string' ? `'${c}'` : String(c))).join(', ')})`)
    .join(' ');

export default function EvaluationPanel({ report, exercise }: { report: EvaluationReport; exercise: Exercise }) {
  const accepted = report.verdict === 'accepted';
  const total = report.datasets.length;
  const passed = report.datasets.filter((d) => d.verdict === 'accepted').length;
  return (
    <section aria-label="Evaluation" className="space-y-3 p-4 text-sm lg:px-5">
      <div
        className={`flex flex-wrap items-center gap-2 rounded-md border p-3 ${
          accepted
            ? 'border-ok/40 bg-ok-bg text-ok-ink'
            : 'border-bad/40 bg-bad-bg text-bad-ink'
        }`}
      >
        <Icon name={accepted ? 'check' : 'alert'} />
        <h3 data-testid="verdict" className="font-heading text-base font-semibold">
          {VERDICTS[report.verdict]}
        </h3>
        {total > 1 && (
          <span className="ml-auto font-mono text-xs">
            {passed} of {total} data checks passed
          </span>
        )}
      </div>
      {report.feedback.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      <ul className="space-y-2">
        {report.datasets.map((d) => (
          <li key={d.datasetId} className="space-y-1 rounded-md border border-line p-3">
            <p className="flex flex-wrap items-center gap-2">
              <Chip tone={d.verdict === 'accepted' ? 'success' : 'error'} icon={d.verdict === 'accepted' ? 'check' : 'close'}>
                {d.verdict === 'accepted' ? 'Passed' : 'Failed'}
              </Chip>
              <span className="sr-only">:</span>
              <span className="font-medium">{d.label}</span>
            </p>
            {d.mismatch && <p className="text-soft">{describeMismatch(d.mismatch)}</p>}
            {d.mismatch?.type === 'rows' && (
              <div className="space-y-0.5 font-mono text-xs text-soft">
                {d.mismatch.missing.length > 0 && <p>Missing, for example: {show(d.mismatch.missing)}</p>}
                {d.mismatch.extra.length > 0 && <p>Unexpected, for example: {show(d.mismatch.extra)}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {accepted && <p className="text-soft">{exercise.explanation}</p>}
    </section>
  );
}
