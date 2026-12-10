import type { ExecReply } from '../engine/types';
import { Icon, type IconName } from './icons';
import ResultsTable from './ResultsTable';
import type { Output } from './useRunner';
import { muted } from './ui';

const rows = (n: number) => `${n} row${n === 1 ? '' : 's'}`;

function status(reply: ExecReply): { label: string; icon: IconName; tone: string } {
  if (reply.status === 'ok') return { label: 'Success', icon: 'check', tone: 'bg-ok-bg text-ok-ink' };
  if (reply.kind === 'cancelled') return { label: 'Cancelled', icon: 'close', tone: 'bg-warn-bg text-warn-ink' };
  return { label: reply.kind === 'timeout' ? 'Timed out' : 'Error', icon: 'alert', tone: 'bg-bad-bg text-bad-ink' };
}

const Empty = ({ icon, children }: { icon: IconName; children: React.ReactNode }) => (
  <div className={`flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm ${muted}`}>
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-low text-brand">
      <Icon name={icon} size={20} />
    </span>
    {children}
  </div>
);

/** The results panel: its heading with what really happened, and the rows or message below. */
export default function PlaygroundResults({ output }: { output: Output }) {
  const reply = output.type === 'run' ? output.reply : null;
  const state = reply && status(reply);
  return (
    <div aria-live="polite" data-testid="output" className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-low px-3 py-1.5">
        <h2 className="text-sm font-bold">Query Results</h2>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {output.type === 'busy' && <span className={muted}>{output.label}</span>}
          {state && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${state.tone}`}>
              <Icon name={state.icon} size={12} />
              {state.label}
            </span>
          )}
          {reply?.status === 'ok' && (
            <span className={muted}>
              {reply.columns.length > 0 && `${rows(reply.rows.length)} · `}
              {reply.elapsedMs.toFixed(1)} ms
            </span>
          )}
        </div>
      </div>
      {reply?.freshDatabase && <p className="border-b border-line bg-warn-bg px-3 py-1.5 text-xs text-warn-ink">Started from a fresh copy of the data.</p>}
      {reply?.status === 'ok' && reply.truncated && (
        <p role="alert" className="border-b border-line bg-warn-bg px-3 py-1.5 text-xs font-semibold text-warn-ink">
          Result truncated: the {reply.truncated} limit was reached. This is not the whole result, and any later statements were not run.
        </p>
      )}
      {reply?.status === 'ok' && reply.columns.length > 0 && reply.changes > 0 && (
        <p className="border-b border-line px-3 py-1.5 text-xs">{reply.changes} row(s) changed.</p>
      )}
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {output.type === 'idle' && (
          <Empty icon="terminal">
            <p>Run a query to see its rows here.</p>
          </Empty>
        )}
        {output.type === 'busy' && (
          <Empty icon="clock">
            <p>Waiting for SQLite…</p>
          </Empty>
        )}
        {reply?.status === 'error' && (
          <div role="alert" className="m-3 rounded-md border-l-4 border-bad bg-bad-bg p-3 text-bad-ink">
            <p className="text-sm font-semibold">The query did not finish</p>
            <p className="mt-1 whitespace-pre-wrap break-words font-mono text-xs">{reply.message}</p>
          </div>
        )}
        {reply?.status === 'ok' &&
          (reply.columns.length > 0 ? (
            <>
              <ResultsTable grid label="Query result" columns={reply.columns} rows={reply.rows} />
              {reply.rows.length === 0 && <p className={`p-4 text-center text-sm ${muted}`}>The query returned no rows.</p>}
            </>
          ) : (
            <Empty icon="check">
              <p className="font-semibold text-ink">Statement completed. It returns no rows.</p>
              <p>{reply.changes} row(s) changed</p>
            </Empty>
          ))}
      </div>
    </div>
  );
}
