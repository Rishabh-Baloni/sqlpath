'use client';

import { useEngine } from './providers';

export default function EngineStatus() {
  const { engine } = useEngine();
  return (
    <span className="ml-auto rounded-full border border-gray-300 px-2 py-0.5 font-mono text-xs text-gray-600 dark:border-gray-700 dark:text-gray-400" data-testid="engine-status">
      {engine.status === 'ready' ? `SQLite ${engine.version}` : engine.status === 'loading' ? 'Loading SQLite…' : 'SQLite unavailable'}
    </span>
  );
}
