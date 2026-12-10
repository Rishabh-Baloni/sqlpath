import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SkillState, UnitStatus } from '../learning/evidence';
import { Icon, type IconName } from './icons';
import { LEVELS, SKILL_LABELS, UNIT_LABELS } from './labels';
import { eyebrow as eyebrowClass, muted, title } from './ui';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'info';

const TONES: Record<Tone, string> = {
  neutral: 'bg-mid text-soft',
  accent: 'bg-brand text-on-brand',
  success: 'bg-ok-bg text-ok-ink',
  warning: 'bg-warn-bg text-warn-ink',
  error: 'bg-bad-bg text-bad-ink',
  info: 'bg-low text-brand',
};

/** A small label: status is never shown by colour alone. */
export function Chip({ tone = 'neutral', icon, children, className = '' }: { tone?: Tone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

const DIFFICULTY_TONE = { easy: 'success', medium: 'warning', hard: 'error' } as const;

export function Difficulty({ level }: { level: keyof typeof LEVELS }) {
  return <Chip tone={DIFFICULTY_TONE[level]}>{LEVELS[level]}</Chip>;
}

const SKILL_LOOK: Record<SkillState, { tone: Tone; icon: IconName }> = {
  not_assessed: { tone: 'neutral', icon: 'circleDashed' },
  learning: { tone: 'info', icon: 'school' },
  practising: { tone: 'info', icon: 'code' },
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

const UNIT_LOOK: Record<UnitStatus, { colour: string; icon: IconName }> = {
  not_started: { colour: 'text-soft', icon: 'circleDashed' },
  in_progress: { colour: 'text-brand', icon: 'play' },
  practice: { colour: 'text-brand', icon: 'code' },
  done: { colour: 'text-ok', icon: 'check' },
  reinforce: { colour: 'text-bad', icon: 'wrench' },
};

/** Quiet text, not a badge: a list of lessons should read as a list. */
export function UnitChip({ status }: { status: UnitStatus }) {
  const look = UNIT_LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${look.colour}`}>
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
            {i > 0 && <Icon name="chevronRight" size={12} className="text-outline" />}
            {item.href ? (
              <Link className="text-brand hover:underline" href={item.href}>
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

/** Page title block: mono eyebrow, display title, intro, actions at the right, hairline below. */
export function PageHeader({ title: text, eyebrow, intro, actions }: { title: ReactNode; eyebrow?: ReactNode; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-line pb-6">
      <div className="min-w-0">
        {eyebrow && <p className={`mb-1 ${eyebrowClass}`}>{eyebrow}</p>}
        <h1 className={title}>{text}</h1>
        {intro && <p className={`mt-2 max-w-xl text-[15px] ${muted}`}>{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A thin bar showing a real count against a real target. The numbers beside it carry the meaning. */
export function Bar({ value, max, tone = 'accent' }: { value: number; max: number; tone?: 'accent' | 'success' | 'warning' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const fill = { accent: 'bg-brand', success: 'bg-ok', warning: 'bg-warn' }[tone];
  return (
    <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-high">
      <span className={`block h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
    </span>
  );
}
