'use client';

import { useEffect } from 'react';
import { StateCard } from '../components/blocks';
import { plain, primary } from '../components/ui';

/** Shown when a page fails to render. Saved progress is left exactly as it is. */
export default function PageError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <StateCard
      alert
      title="Something went wrong"
      actions={
        <>
          <button className={primary} onClick={() => retry()}>
            Try again
          </button>
          {/* A full load, so that nothing from the failed page is carried over. */}
          {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination */}
          <button className={plain} onClick={() => window.location.assign('/')}>
            Return home
          </button>
        </>
      }
    >
      <p>This page could not be shown. Your saved progress has not been changed.</p>
    </StateCard>
  );
}
