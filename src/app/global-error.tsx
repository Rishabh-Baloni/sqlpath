'use client';

import { useEffect } from 'react';
import { StateCard } from '../components/blocks';
import { plain, primary } from '../components/ui';
import './globals.css';

/** The last resort, when the application frame itself fails. It replaces the whole document. */
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="en">
      <body className="antialiased">
        <StateCard
          alert
          title="SQLPath could not start"
          actions={
            <>
              <button className={primary} onClick={() => window.location.reload()}>
                Reload
              </button>
              {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination */}
              <button className={plain} onClick={() => window.location.assign('/')}>
                Return home
              </button>
            </>
          }
        >
          <p>Reloading usually helps. Your saved progress has not been changed.</p>
        </StateCard>
      </body>
    </html>
  );
}
