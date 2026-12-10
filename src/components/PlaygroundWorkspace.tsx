'use client';

import { useState } from 'react';
import { PLAYGROUND } from '../content/playground';
import { schemaSql, setupSql } from '../content/setupSql';
import DataTables from './DataTables';
import EngineStatus from './EngineStatus';
import { useProgress } from './providers';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { button, code, plain, rule } from './ui';
import { useRunner } from './useRunner';

const ID = 'playground';
const FIRST_QUERY = 'SELECT * FROM employee;';
const COMPLETIONS = Object.fromEntries(PLAYGROUND.tables.map((t) => [t.name, t.columns.map((c) => c.name)]));
// Outside the component so that leaving and returning keeps the same database.
let epoch = 0;

export default function PlaygroundWorkspace() {
  const { repository, drafts } = useProgress();
  const runner = useRunner();
  const [database, setDatabase] = useState(() => epoch);
  const query = drafts[ID]?.sql ?? FIRST_QUERY;

  const run = () =>
    runner.run({ sql: query, setupSql: setupSql(PLAYGROUND.tables, PLAYGROUND.data), mode: 'sandbox', sessionKey: `${ID}:${database}` });

  const reset = () => {
    setDatabase(++epoch);
    runner.clear();
  };

  const { output } = runner;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[9fr_11fr]">
      <section aria-label="Problem" className={`min-w-0 space-y-4 border-b p-4 text-sm lg:row-span-2 lg:border-b-0 lg:border-r lg:p-5 ${rule}`}>
        <h2 className="font-heading text-xl font-bold tracking-tight">Playground</h2>
        <p>
          Experiment freely. Changes (including transactions) apply to a temporary copy in your browser and last until you
          reset or reload the page, or a running query has to be stopped. Nothing here is graded.
        </p>
        <details className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
          <summary className="cursor-pointer font-medium">Schema</summary>
          <pre className={`mt-2 ${code}`}>{schemaSql(PLAYGROUND.tables)}</pre>
        </details>
        <DataTables tables={PLAYGROUND.tables} data={PLAYGROUND.data} heading="Starting data" />
      </section>

      <section aria-label="Editor and results" className="flex min-w-0 flex-col lg:col-start-2">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-3 dark:border-gray-800 lg:px-4">
          <button className={plain} onClick={run} disabled={!runner.ready}>
            Run
          </button>
          <button className={`${button} border-red-600 text-red-700 dark:text-red-400`} onClick={runner.stop} disabled={!runner.busy}>
            Cancel
          </button>
          <button className={plain} onClick={reset} disabled={runner.busy}>
            Reset database
          </button>
          <EngineStatus />
        </div>
        <SqlEditor value={query} schema={COMPLETIONS} onChange={(value) => void repository.saveDraft(ID, value, Date.now())} onRun={run} />
        <p className="px-4 py-1.5 text-xs text-gray-600 dark:text-gray-400">Ctrl/⌘ + Enter runs. SQLite dialect.</p>
        <div aria-live="polite" data-testid="output">
          {output.type === 'idle' && <p className="p-4 text-sm text-gray-600 dark:text-gray-400">Results appear here.</p>}
          {output.type === 'busy' && <p className="p-4 text-sm">{output.label}</p>}
          {output.type === 'run' && <RunResult reply={output.reply} />}
        </div>
      </section>
    </div>
  );
}
