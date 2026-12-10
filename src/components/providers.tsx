'use client';

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ProgressRepository, type ChannelLike } from '../storage/repository';
import { useExecution } from './useExecution';

const Engine = createContext<ReturnType<typeof useExecution> | null>(null);
const Progress = createContext<ProgressRepository | null>(null);

function createRepository() {
  if (typeof window === 'undefined') return new ProgressRepository(undefined);
  const channel = typeof BroadcastChannel === 'undefined' ? null : (new BroadcastChannel('sqlmentor') as ChannelLike);
  return new ProgressRepository(window.indexedDB, channel);
}

/** One SQL engine and one progress store for the whole application. */
export default function Providers({ children }: { children: React.ReactNode }) {
  const engine = useExecution();
  const [repository] = useState(createRepository);

  useEffect(() => {
    void repository.open();
  }, [repository]);

  return (
    <Engine.Provider value={engine}>
      <Progress.Provider value={repository}>{children}</Progress.Provider>
    </Engine.Provider>
  );
}

export const useEngine = () => useContext(Engine)!;

export function useProgress() {
  const repository = useContext(Progress)!;
  const snapshot = useSyncExternalStore(repository.subscribe, repository.getSnapshot, repository.getServerSnapshot);
  return { repository, ...snapshot };
}

/**
 * The current time for deciding what is due. Refreshed each minute, and never
 * earlier than the newest recorded event.
 */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  const { events } = useProgress();
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return useMemo(() => events.reduce((latest, e) => Math.max(latest, e.at), now), [events, now]);
}
