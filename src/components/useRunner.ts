'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Exercise } from '../content/types';
import type { ExecReply, ExecRequest } from '../engine/types';
import { evaluate, type EvaluationReport } from '../grading/evaluate';
import { useEngine } from './providers';

export type Output =
  | { type: 'idle' }
  | { type: 'busy'; label: string }
  | { type: 'run'; reply: ExecReply }
  | { type: 'graded'; report: EvaluationReport };

/** Runs one query at a time for a component, and cancels it if the component goes away. */
export function useRunner() {
  const { engine, getClient } = useEngine();
  const [output, setOutput] = useState<Output>({ type: 'idle' });
  /** Bumped on every new action; older results are then discarded. */
  const generation = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const running = useRef(false);

  const stop = useCallback(() => {
    abort.current?.abort();
    if (running.current) getClient().cancel();
  }, [getClient]);

  useEffect(
    () => () => {
      generation.current++;
      stop();
    },
    [stop],
  );

  const ready = engine.status === 'ready' && output.type !== 'busy';

  const run = async (request: ExecRequest) => {
    if (!ready || running.current) return;
    const mine = ++generation.current;
    running.current = true;
    setOutput({ type: 'busy', label: 'Running…' });
    const reply = await getClient().execute(request);
    running.current = false;
    if (generation.current === mine) setOutput({ type: 'run', reply });
    return reply;
  };

  /** Resolves with the report even if the view has moved on, so it can still be recorded. */
  const grade = async (exercise: Exercise, sql: string): Promise<EvaluationReport | null> => {
    if (!ready || running.current) return null;
    const mine = ++generation.current;
    running.current = true;
    const controller = new AbortController();
    abort.current = controller;
    setOutput({ type: 'busy', label: 'Evaluating…' });
    const report = await evaluate(exercise, sql, getClient().execute, controller.signal);
    running.current = false;
    if (generation.current === mine) setOutput({ type: 'graded', report });
    return report;
  };

  const clear = () => {
    generation.current++;
    stop();
    setOutput({ type: 'idle' });
  };

  return { output, ready, busy: output.type === 'busy', run, grade, stop, clear };
}
