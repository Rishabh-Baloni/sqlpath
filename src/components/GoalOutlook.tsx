'use client';

import { CONTENT } from '../content';
import { area } from '../content/curriculum';
import { RULES } from '../learning/config';
import { outlook } from '../learning/plan';
import { preferencesFrom } from '../learning/preferences';
import { useNow, useProgress } from './providers';
import { muted } from './ui';

const FITS = { yes: 'fits', partly: 'only partly fits', no: 'will probably not be reached' };

/** What is left before the saved deadline. Nothing is shown without one. */
export default function GoalOutlook() {
  const { events } = useProgress();
  const now = useNow();
  const view = outlook(CONTENT, events, now);
  const { deadline } = preferencesFrom(events);
  if (view.daysLeft === null) return null;

  if (view.daysLeft < 0) {
    return (
      <p className="border-t border-line pt-3 text-[13px] font-medium" data-testid="goal">
        Your date, {deadline}, has passed. Set a new one, or remove it.
      </p>
    );
  }
  return (
    <div className="space-y-1 border-t border-line pt-3 text-[13px]" data-testid="outlook">
      <p>
        {view.daysLeft} days until {deadline}. Rough estimate: about {view.neededMinutes} minutes of work remain, and you have about{' '}
        {view.availableMinutes}.
      </p>
      {view.daysLeft <= RULES.closeDeadlineDays && <p className={muted}>With little time left, optional lessons are put last.</p>}
      <details>
        <summary className="cursor-pointer py-1 font-medium">Estimate by area, in order</summary>
        <ul className="grid gap-x-4 sm:grid-cols-2">
          {view.areas.map((a) => (
            <li key={a.area}>
              {area(a.area).title}: {a.minutes ? `about ${a.minutes} min, ${FITS[a.fits]}` : 'no required work left'}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
