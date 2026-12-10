import type { ExecReply } from '../engine/types';
import ResultsTable from './ResultsTable';

export default function RunResult({ reply }: { reply: ExecReply }) {
  const note = reply.freshDatabase ? <p className="px-4 pt-3 text-xs text-amber-800 dark:text-amber-300">Started from a fresh copy of the data.</p> : null;
  if (reply.status === 'error') {
    return (
      <>
        {note}
        <p role="alert" className="p-4 text-sm text-red-800 dark:text-red-300">
          {reply.message}
        </p>
      </>
    );
  }
  const count = `${reply.rows.length} row${reply.rows.length === 1 ? '' : 's'}`;
  return (
    <>
      {note}
      {reply.truncated && (
        <p role="alert" className="px-4 pt-3 text-sm font-semibold text-amber-800 dark:text-amber-300">
          Result truncated: the {reply.truncated} limit was reached. This is not the whole result, and any later statements were not run.
        </p>
      )}
      <p className="px-4 py-2 font-mono text-xs text-gray-600 dark:text-gray-400">
        {reply.columns.length ? count : `Done. ${reply.changes} row(s) changed`} · {reply.elapsedMs.toFixed(1)} ms
      </p>
      {reply.columns.length > 0 && (
        <div className="px-4 pb-4">
          <ResultsTable label="Query result" columns={reply.columns} rows={reply.rows} />
        </div>
      )}
    </>
  );
}
