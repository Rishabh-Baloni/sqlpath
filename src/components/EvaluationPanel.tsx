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
  const failed = report.datasets.filter((d) => d.verdict !== 'accepted');
  const evidence = (d: (typeof failed)[number]) => (
    <>
      {d.mismatch && <p className="text-soft">{describeMismatch(d.mismatch)}</p>}
      {d.mismatch?.type === 'rows' && (
        <div className="space-y-0.5 font-mono text-xs text-soft">
          {d.mismatch.missing.length > 0 && <p>Missing, for example: {show(d.mismatch.missing)}</p>}
          {d.mismatch.extra.length > 0 && <p>Unexpected, for example: {show(d.mismatch.extra)}</p>}
        </div>
      )}
    </>
  );

  return (
    <section aria-label="Evaluation" className="space-y-3 p-4 text-sm">
      <div className={`flex flex-wrap items-center gap-3 rounded-lg border-l-4 px-4 py-3 ${accepted ? 'border-ok bg-ok-bg text-ok-ink' : 'border-bad bg-bad-bg text-bad-ink'}`}>
        <Icon name={accepted ? 'check' : 'alert'} size={22} />
        <h3 data-testid="verdict" className="font-heading text-xl font-bold">
          {VERDICTS[report.verdict]}
        </h3>
        {total > 1 && (
          <span className="ml-auto font-mono text-xs font-semibold">
            {passed} of {total} data checks passed
          </span>
        )}
      </div>
      {report.feedback.map((line, i) => (
        <p key={i} className="leading-6">
          {line}
        </p>
      ))}
      <ul className="flex flex-wrap gap-2">
        {report.datasets
          .filter((d) => d.verdict === 'accepted')
          .map((d) => (
            <li key={d.datasetId} className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs">
              <Icon name="check" size={13} className="text-ok" />
              <span className="sr-only">Passed: </span>
              {d.label}
            </li>
          ))}
      </ul>
      {failed.map((d, i) => (
        // The first failure is the one to work on; the rest are a click away.
        <details key={d.datasetId} open={i === 0} className="rounded-md border border-line">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2">
            <Chip tone="error" icon="close">
              Failed
            </Chip>
            <span className="sr-only">:</span>
            <span className="font-medium">{d.label}</span>
          </summary>
          <div className="space-y-1 border-t border-line px-3 py-2">{evidence(d)}</div>
        </details>
      ))}
      {accepted && <p className="leading-6 text-soft">{exercise.explanation}</p>}
    </section>
  );
}
