'use client';

import { useState } from 'react';
import { PLAYGROUND } from '../content/playground';
import { schemaSql, setupSql } from '../content/setupSql';
import { asCells } from './DataTables';
import EngineStatus from './EngineStatus';
import { Icon } from './icons';
import { useProgress } from './providers';
import ResultsTable from './ResultsTable';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { code, danger, muted, plain, primary, quiet } from './ui';
import { useRunner } from './useRunner';

const ID = 'playground';
const FIRST_QUERY = 'SELECT * FROM employee;';
const COMPLETIONS = Object.fromEntries(PLAYGROUND.tables.map((t) => [t.name, t.columns.map((c) => c.name)]));
// Outside the component so that leaving and returning keeps the same database.
let epoch = 0;

type Pane = 'editor' | 'results' | 'schema';

export default function PlaygroundWorkspace() {
  const { repository, drafts } = useProgress();
  const runner = useRunner();
  const [database, setDatabase] = useState(() => epoch);
  const [pane, setPane] = useState<Pane>('editor');
  const query = drafts[ID]?.sql ?? FIRST_QUERY;

  const run = () => {
    setPane('results');
    return runner.run({ sql: query, setupSql: setupSql(PLAYGROUND.tables, PLAYGROUND.data), mode: 'sandbox', sessionKey: `${ID}:${database}` });
  };

  const reset = () => {
    setDatabase(++epoch);
    runner.clear();
  };

  const { output } = runner;
  const shownIn = (name: Pane) => (pane === name ? '' : 'hidden lg:block');

  return (
    <div className="lg:flex lg:h-screen lg:flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-low px-4 py-2 lg:px-6">
        <h1 className="font-heading text-lg font-semibold">SQL Playground</h1>
        <EngineStatus />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button className={primary} onClick={run} disabled={!runner.ready}>
            <Icon name="play" size={14} />
            Run
          </button>
          <button className={runner.busy ? danger : plain} onClick={runner.stop} disabled={!runner.busy}>
            Cancel
          </button>
          <button className={quiet} onClick={reset} disabled={runner.busy}>
            Reset database
          </button>
        </div>
      </div>
      <div role="tablist" aria-label="Playground panes" className="grid grid-cols-3 border-b border-line bg-paper lg:hidden">
        {(
          [
            ['editor', 'Editor'],
            ['results', 'Results'],
            ['schema', `Schema (${PLAYGROUND.tables.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={`pane-tab-${id}`}
            aria-selected={pane === id}
            aria-controls={`pane-${id}`}
            className={`min-h-11 border-b-2 px-2 text-sm font-medium ${pane === id ? 'border-brand text-ink' : 'border-transparent text-soft'}`}
            onClick={() => setPane(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[250px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <section
          id="pane-schema"
          role="tabpanel"
          aria-label="Schema explorer"
          className={`min-w-0 space-y-2 p-3 lg:overflow-y-auto lg:border-r lg:border-line ${shownIn('schema')}`}
        >
          <p className="flex justify-between px-1 text-xs font-semibold uppercase tracking-wide text-soft">
            <span>Schema explorer</span>
            <span className="font-mono normal-case">{PLAYGROUND.tables.length} {PLAYGROUND.tables.length === 1 ? 'table' : 'tables'}</span>
          </p>
          {PLAYGROUND.tables.map((table, i) => (
            <details key={table.name} open={i === 0} className="rounded-md border border-line bg-paper">
              <summary className="flex min-h-10 items-center justify-between gap-2 px-2.5 font-mono text-xs">
                <span className="font-semibold">{table.name}</span>
                <span className={muted}>{PLAYGROUND.data[table.name].length} rows</span>
              </summary>
              <div className="space-y-2 border-t border-line p-2.5">
                <dl className="space-y-0.5 font-mono text-xs">
                  {table.columns.map((c) => (
                    <div key={c.name} className="flex justify-between gap-2">
                      <dt>{c.name}</dt>
                      <dd className={muted}>
                        {c.type}
                        {c.primaryKey ? ' PK' : ''}
                      </dd>
                    </div>
                  ))}
                </dl>
                <details>
                  <summary className="text-xs font-medium">Starting data</summary>
                  <div className="mt-1.5">
                    <ResultsTable label={`Data in ${table.name}`} columns={table.columns.map((c) => c.name)} rows={asCells(PLAYGROUND.data[table.name])} />
                  </div>
                </details>
              </div>
            </details>
          ))}
          <details>
            <summary className="px-1 py-1 text-xs font-medium">CREATE statements</summary>
            <pre className={`mt-1 ${code}`}>{schemaSql(PLAYGROUND.tables)}</pre>
          </details>
          <p className={`border-t border-line px-1 pt-3 text-xs ${muted}`}>
            Changes, including transactions, apply to a temporary copy in your browser and last until you reset or reload the page, or a running query has
            to be stopped. Nothing here is graded.
          </p>
        </section>

        <section aria-label="Editor and results" className="flex min-h-0 min-w-0 flex-col bg-paper">
          <div id="pane-editor" role="tabpanel" aria-label="Editor" className={`editor-fill lg:flex lg:h-1/2 lg:shrink-0 lg:flex-col ${shownIn('editor')}`}>
            <div className="lg:min-h-0 lg:flex-1">
              <SqlEditor value={query} schema={COMPLETIONS} onChange={(value) => void repository.saveDraft(ID, value, Date.now())} onRun={run} />
            </div>
            <p className={`border-b border-line px-4 py-1.5 text-xs ${muted}`}>Ctrl/⌘ + Enter runs. SQLite dialect.</p>
          </div>
          <div id="pane-results" role="tabpanel" aria-label="Results" className={`min-h-[12rem] lg:min-h-0 lg:flex-1 lg:overflow-y-auto ${shownIn('results')}`}>
            <div aria-live="polite" data-testid="output">
              {output.type === 'idle' && (
                <div className={`flex flex-col items-center gap-2 px-4 py-10 text-center ${muted}`}>
                  <Icon name="terminal" size={22} />
                  <p>Run a query to see its rows here.</p>
                </div>
              )}
              {output.type === 'busy' && <p className="p-4">{output.label}</p>}
              {output.type === 'run' && <RunResult reply={output.reply} />}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
