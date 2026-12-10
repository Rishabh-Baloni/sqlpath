'use client';

import { useEngine } from './providers';

export default function EngineStatus() {
  const { engine } = useEngine();
  return (
    <span className="whitespace-nowrap font-mono text-xs text-soft" data-testid="engine-status">
      {engine.status === 'ready' ? `SQLite ${engine.version}` : engine.status === 'loading' ? 'Loading SQLite…' : 'SQLite unavailable'}
    </span>
  );
}
