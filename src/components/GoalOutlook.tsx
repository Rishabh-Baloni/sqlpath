'use client';

import Link from 'next/link';
import { CONTENT } from '../content';
import { area } from '../content/curriculum';
import { RULES } from '../learning/config';
import { GOALS } from '../learning/interview';
import { outlook } from '../learning/plan';
import { preferencesFrom } from '../learning/preferences';
import { useNow, useProgress } from './providers';
import { link, muted } from './ui';

const FITS = { yes: 'fits', partly: 'only partly fits', no: 'will probably not be reached' };

/** The saved goal and deadline, with a rough view of what is left. */
export default function GoalOutlook() {
  const { events } = useProgress();
  const now = useNow();
  const view = outlook(CONTENT, events, now);
  const { goal, deadline, minutes } = preferencesFrom(events);

  return (
    <div className="space-y-2 border-t border-line pt-3 text-[13px]" data-testid="goal">
      <p>
        {goal ? GOALS[goal] : 'No goal set'} · {minutes} minutes a day ·{' '}
        {view.daysLeft === null ? 'no deadline' : view.daysLeft < 0 ? `the date ${deadline} has passed` : `${view.daysLeft} days until ${deadline}`}
      </p>
      {view.daysLeft !== null && view.daysLeft < 0 && <p className="font-medium">Set a new date, or remove it.</p>}
      {view.daysLeft !== null && view.daysLeft >= 0 && (
        <div data-testid="outlook" className="space-y-1">
          <p>
            Rough estimate: about {view.neededMinutes} minutes of work remain, and you have about {view.availableMinutes}. Taken in order:
          </p>
          <ul className="grid gap-x-4 sm:grid-cols-2">
            {view.areas.map((a) => (
              <li key={a.area}>
                {area(a.area).title}: {a.minutes ? `about ${a.minutes} min, ${FITS[a.fits]}` : 'no required work left'}
              </li>
            ))}
          </ul>
          {view.daysLeft <= RULES.closeDeadlineDays && <p className={muted}>With little time left, optional lessons are put last.</p>}
        </div>
      )}
      <p>
        <Link className={link} href="/diagnostic/">
          Take the diagnostic
        </Link>
      </p>
    </div>
  );
}
