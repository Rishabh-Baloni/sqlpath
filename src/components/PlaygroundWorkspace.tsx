'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLAYGROUND } from '../content/playground';
import { setupSql } from '../content/setupSql';
import type { Cell, ExecReply } from '../engine/types';
import { asCells } from './DataTables';
import EngineStatus from './EngineStatus';
import { Icon } from './icons';
import PlaygroundResults from './PlaygroundResults';
import { identifier, initialSchema, readSchema, type SchemaTable } from './playgroundSchema';
import { useEngine, useProgress } from './providers';
import ResultsTable from './ResultsTable';
import SchemaExplorer from './SchemaExplorer';
import SqlCode from './SqlCode';
import SqlEditor from './SqlEditor';
import { card, danger, muted, plain, primary, quiet } from './ui';
import { useRunner } from './useRunner';

const ID = 'playground';
const FIRST_QUERY = 'SELECT * FROM employee;';
const SETUP = setupSql(PLAYGROUND.tables, PLAYGROUND.data);
const SAMPLE_ROWS = 50;

// Outside the component so that leaving and returning keeps the same database and what is known about it.
const kept = { epoch: 0, tables: initialSchema(), changed: false, rebuilt: false, split: 50 };

type Pane = 'schema' | 'editor' | 'results';
type Popup =
  | { type: 'data'; table: string; columns: string[]; rows: Cell[][]; total: number | null }
  | { type: 'create'; table: string; sql: string }
  | { type: 'reset' };

const inSandbox = (sql: string, epoch: number) => ({ sql, setupSql: SETUP, mode: 'sandbox' as const, sessionKey: `${ID}:${epoch}` });

export default function PlaygroundWorkspace() {
  const { repository, drafts } = useProgress();
  const { engine, getClient } = useEngine();
  const runner = useRunner();
  const [tables, setTables] = useState(kept.tables);
  const [rebuilt, setRebuilt] = useState(false);
  const [pane, setPane] = useState<Pane>('editor');
  const [split, setSplit] = useState(kept.split);
  const [popup, setPopup] = useState<Popup | null>(null);
  const column = useRef<HTMLDivElement>(null);
  const reading = useRef<Promise<void> | null>(null);
  const query = drafts[ID]?.sql ?? FIRST_QUERY;
  const schema = useMemo(() => Object.fromEntries(tables.map((t) => [t.name, t.columns.map((c) => c.name)])), [tables]);

  const remember = useCallback((next: SchemaTable[], changed: boolean) => {
    kept.tables = next;
    kept.changed = changed;
    setTables(next);
  }, []);

  /** Brings the explorer up to date with the sandbox after something may have changed it. */
  const refresh = useCallback(() => {
    const epoch = kept.epoch;
    const work = readSchema((sql) => getClient().execute(inSandbox(sql, epoch))).then((found) => {
      if (!found || kept.epoch !== epoch) return;
      // Reading rebuilt a lost database: the next result should say so.
      if (found.fresh) kept.rebuilt = true;
      remember(found.tables, !found.fresh);
    });
    reading.current = work;
    return work;
  }, [getClient, remember]);

  // On return, the database may have been dropped to make room for an exercise.
  useEffect(() => {
    if (engine.status === 'ready' && kept.changed) void refresh();
  }, [engine.status, refresh]);

  const run = async () => {
    setPane('results');
    await reading.current;
    const reply: ExecReply | undefined = await runner.run(inSandbox(query, kept.epoch));
    if (!reply) return;
    setRebuilt(kept.rebuilt);
    kept.rebuilt = false;
    // A cancelled query, or one stopped by killing the worker, takes the database with it.
    if (reply.status === 'error' && (reply.kind === 'cancelled' || (reply.kind === 'timeout' && reply.elapsedMs === 0))) {
      remember(initialSchema(), false);
    } else void refresh();
  };

  const reset = () => {
    kept.epoch += 1;
    kept.rebuilt = false;
    remember(initialSchema(), false);
    setRebuilt(false);
    runner.clear();
    setPopup(null);
  };

  const showData = async (table: SchemaTable) => {
    const columns = table.columns.map((c) => c.name);
    if (!kept.changed) {
      const rows = asCells(PLAYGROUND.data[table.name]);
      setPopup({ type: 'data', table: table.name, columns, rows: rows.slice(0, SAMPLE_ROWS), total: rows.length });
      return;
    }
    await reading.current;
    const reply = await getClient().execute(inSandbox(`SELECT * FROM ${identifier(table.name)} LIMIT ${SAMPLE_ROWS}`, kept.epoch));
    if (reply.freshDatabase) {
      kept.rebuilt = true;
      remember(initialSchema(), false);
    }
    if (reply.status === 'ok') setPopup({ type: 'data', table: table.name, columns: reply.columns, rows: reply.rows, total: table.rows });
  };

  const resize = (value: number) => {
    kept.split = Math.round(Math.min(75, Math.max(25, value)));
    setSplit(kept.split);
  };

  const { output } = runner;
  const shownOutput = output.type === 'run' && rebuilt ? { ...output, reply: { ...output.reply, freshDatabase: true } } : output;
  const shown = (name: Pane) => (pane === name ? 'flex' : 'hidden lg:flex');

  const controls = (
    <>
      <button className={runner.busy ? danger : plain} onClick={runner.stop} disabled={!runner.busy}>
        Cancel
      </button>
      <button className={primary} onClick={run} disabled={!runner.ready}>
        <Icon name="play" size={14} />
        Run query
      </button>
    </>
  );

  return (
    <div className="playground flex h-[calc(100dvh-7rem)] min-h-[28rem] flex-col lg:h-[calc(100dvh-2.1rem)] lg:min-h-[34rem]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 lg:px-4 lg:pb-0 lg:pt-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="font-heading text-xl font-bold tracking-tight">SQL Playground</h1>
          <p className="flex items-baseline gap-1.5">
            <EngineStatus />
            <span className={`font-mono text-xs ${muted}`}>· temporary sandbox</span>
          </p>
        </div>
        <div className="flex items-center gap-2 lg:hidden">{controls}</div>
      </div>

      <div role="tablist" aria-label="Playground panes" className="grid grid-cols-3 border-b border-line lg:hidden">
        {(['schema', 'editor', 'results'] as const).map((id) => (
          <button
            key={id}
            role="tab"
            id={`pane-tab-${id}`}
            aria-selected={pane === id}
            aria-controls={`pane-${id}`}
            className={`min-h-11 border-b-2 px-2 text-sm font-medium capitalize ${pane === id ? 'border-brand bg-low font-bold text-brand' : 'border-transparent text-soft'}`}
            onClick={() => setPane(id)}
          >
            {id}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] p-3 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-3 lg:px-4">
        <section id="pane-schema" role="tabpanel" aria-label="Database Explorer" className={`${card} min-h-0 min-w-0 flex-col overflow-hidden ${shown('schema')}`}>
          <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line bg-low px-3">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Icon name="database" size={16} className="text-brand" />
              Database Explorer
            </h2>
            <span className={`whitespace-nowrap font-mono text-xs ${muted}`}>
              {tables.length} {tables.length === 1 ? 'table' : 'tables'}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <SchemaExplorer
              tables={tables}
              disabled={runner.busy}
              onData={(t) => void showData(t)}
              onCreate={(t) => setPopup({ type: 'create', table: t.name, sql: t.sql })}
            />
          </div>
          <div className="space-y-1 border-t border-line p-2">
            <p className={`px-1 text-xs ${muted}`}>Changes last until reset, reload or a cancelled query.</p>
            <button className={`w-full ${quiet}`} onClick={() => setPopup({ type: 'reset' })} disabled={runner.busy}>
              <Icon name="history" size={15} />
              Reset database
            </button>
          </div>
        </section>

        <div ref={column} className={`min-h-0 min-w-0 flex-col ${pane === 'schema' ? 'hidden lg:flex' : 'flex'}`} style={{ '--split': `${split}%` } as React.CSSProperties}>
          <section
            id="pane-editor"
            role="tabpanel"
            aria-label="Editor"
            className={`${card} min-h-0 flex-1 flex-col overflow-hidden lg:h-(--split) lg:min-h-36 lg:flex-none ${shown('editor')}`}
          >
            <div className="hidden min-h-12 items-center justify-between gap-2 border-b border-line bg-low px-3 py-1.5 lg:flex">
              <h2 className="text-sm font-bold">SQL Editor</h2>
              <div className="flex items-center gap-2">{controls}</div>
            </div>
            <div className="min-h-0 flex-1">
              <SqlEditor value={query} schema={schema} onChange={(value) => void repository.saveDraft(ID, value, Date.now())} onRun={run} />
            </div>
            <p className={`flex flex-wrap items-center gap-x-3 border-t border-line px-3 py-1.5 text-xs ${muted}`}>
              <span>
                <kbd className="rounded-sm border border-line bg-low px-1 font-mono">Ctrl/⌘</kbd> + <kbd className="rounded-sm border border-line bg-low px-1 font-mono">Enter</kbd> to run
              </span>
              <span className="ml-auto">SQLite dialect</span>
            </p>
          </section>

          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize editor and results"
            aria-valuenow={split}
            aria-valuemin={25}
            aria-valuemax={75}
            tabIndex={0}
            className="group hidden h-3 shrink-0 cursor-row-resize touch-none items-center justify-center lg:flex"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const box = column.current!.getBoundingClientRect();
              resize(((e.clientY - box.top) / box.height) * 100);
            }}
            onDoubleClick={() => resize(50)}
            onKeyDown={(e) => {
              const to = e.key === 'ArrowUp' ? split - 5 : e.key === 'ArrowDown' ? split + 5 : e.key === 'Home' ? 25 : e.key === 'End' ? 75 : null;
              if (to === null) return;
              e.preventDefault();
              resize(to);
            }}
          >
            <span className="h-1 w-12 rounded-full bg-outline/50 transition-colors group-hover:bg-brand group-focus-visible:bg-brand" />
          </div>

          <section id="pane-results" role="tabpanel" aria-label="Results" className={`${card} min-h-0 flex-1 flex-col overflow-hidden lg:min-h-32 ${shown('results')}`}>
            <PlaygroundResults output={shownOutput} />
          </section>
        </div>
      </div>

      {popup && (
        <Modal
          title={popup.type === 'reset' ? 'Reset the database?' : popup.type === 'data' ? `Sample data: ${popup.table}` : `CREATE statement: ${popup.table}`}
          onClose={() => setPopup(null)}
        >
          {popup.type === 'data' && (
            <>
              <p className={`px-4 py-2 text-xs ${muted}`}>
                {popup.total !== null && popup.total > popup.rows.length
                  ? `First ${popup.rows.length} of ${popup.total} rows`
                  : `${popup.rows.length} ${popup.rows.length === 1 ? 'row' : 'rows'}`}
              </p>
              <div className="flex max-h-[60dvh] flex-col border-t border-line">
                <ResultsTable grid label={`Data in ${popup.table}`} columns={popup.columns} rows={popup.rows} />
              </div>
            </>
          )}
          {popup.type === 'create' && <SqlCode sql={popup.sql} className="max-h-[60dvh] overflow-auto whitespace-pre-wrap break-words bg-low p-4" />}
          {popup.type === 'reset' && (
            <div className="space-y-4 p-4">
              <p className="text-sm">Every change made to the sandbox tables is discarded. Your query stays in the editor.</p>
              <div className="flex justify-end gap-2">
                <button className={plain} onClick={() => setPopup(null)}>
                  Keep changes
                </button>
                <button className={danger} onClick={reset}>
                  Yes, reset
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/** A native modal dialog: it holds focus, closes on Escape and returns focus afterwards. */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-line bg-paper p-0 text-ink shadow-lift backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-low py-1.5 pl-4 pr-2">
        <h2 className="font-heading text-base font-bold">{title}</h2>
        <button type="button" className={quiet} onClick={onClose} aria-label="Close">
          <Icon name="close" size={16} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
