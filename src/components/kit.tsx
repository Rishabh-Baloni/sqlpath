import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SkillState, UnitStatus } from '../learning/evidence';
import { Icon, type IconName } from './icons';
import { SKILL_LABELS, UNIT_LABELS } from './labels';
import { muted, title } from './ui';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'info';

const TONES: Record<Tone, string> = {
  neutral: 'bg-gray-200 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
  accent: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  success: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  error: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  info: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
};

/** A small label with an icon: status is never shown by colour alone. */
export function Chip({ tone = 'neutral', icon, children, className = '' }: { tone?: Tone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

const SKILL_LOOK: Record<SkillState, { tone: Tone; icon: IconName }> = {
  not_assessed: { tone: 'neutral', icon: 'circleDashed' },
  learning: { tone: 'info', icon: 'school' },
  practising: { tone: 'accent', icon: 'code' },
  needs_reinforcement: { tone: 'error', icon: 'wrench' },
  eligible: { tone: 'success', icon: 'target' },
  provisional: { tone: 'success', icon: 'check' },
  revision_due: { tone: 'warning', icon: 'clock' },
  mastered: { tone: 'success', icon: 'award' },
};

export function SkillChip({ state, testId }: { state: SkillState; testId?: string }) {
  const look = SKILL_LOOK[state];
  return (
    <Chip tone={look.tone} icon={look.icon}>
      <span data-testid={testId}>{SKILL_LABELS[state]}</span>
    </Chip>
  );
}

const UNIT_LOOK: Record<UnitStatus, { tone: Tone; icon: IconName }> = {
  not_started: { tone: 'neutral', icon: 'circleDashed' },
  in_progress: { tone: 'info', icon: 'play' },
  practice: { tone: 'accent', icon: 'code' },
  done: { tone: 'success', icon: 'check' },
  reinforce: { tone: 'error', icon: 'wrench' },
};

/** Quiet text, not a badge: a list of lessons should read as a list. */
export function UnitChip({ status }: { status: UnitStatus }) {
  const look = UNIT_LOOK[status];
  const colour = { neutral: muted, accent: 'text-blue-700 dark:text-blue-300', success: 'text-green-800 dark:text-green-300', warning: 'text-amber-800 dark:text-amber-300', error: 'text-red-700 dark:text-red-300', info: 'text-blue-700 dark:text-blue-300' }[look.tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${colour}`}>
      <Icon name={look.icon} size={14} />
      {UNIT_LABELS[status]}
    </span>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-xs">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-1">
            {i > 0 && <Icon name="chevronRight" size={12} className="text-gray-500 dark:text-gray-400" />}
            {item.href ? (
              <Link className="text-blue-700 hover:underline dark:text-blue-400" href={item.href}>
                {item.label}
              </Link>
            ) : (
              <span className={muted} aria-current="page">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Page title block: optional eyebrow and breadcrumb above, actions at the right. */
export function PageHeader({ title: text, intro, actions, id }: { title: ReactNode; intro?: ReactNode; actions?: ReactNode; id?: string }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 space-y-2">
        <h2 id={id} className={title}>
          {text}
        </h2>
        {intro && <p className={`text-[15px] ${muted}`}>{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A thin bar showing a real count against a real target. The numbers beside it carry the meaning. */
export function Bar({ value, max, tone = 'accent' }: { value: number; max: number; tone?: 'accent' | 'success' | 'warning' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const fill = { accent: 'bg-blue-700 dark:bg-blue-400', success: 'bg-green-700 dark:bg-green-400', warning: 'bg-amber-600 dark:bg-amber-400' }[tone];
  return (
    <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
      <span className={`block h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
    </span>
  );
}
