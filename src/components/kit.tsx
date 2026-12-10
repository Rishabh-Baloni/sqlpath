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
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

const DIFFICULTY_TONE = { easy: 'success', medium: 'warning', hard: 'error' } as const;

export function Difficulty({ level }: { level: keyof typeof LEVELS }) {
  return (
    <Chip tone={DIFFICULTY_TONE[level]}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {LEVELS[level]}
    </Chip>
  );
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
export function UnitChip({ status, compact }: { status: UnitStatus; compact?: boolean }) {
  const look = UNIT_LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${look.colour}`} title={compact ? UNIT_LABELS[status] : undefined}>
      <Icon name={look.icon} size={14} />
      <span className={compact ? 'sr-only' : undefined}>{UNIT_LABELS[status]}</span>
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

/** One compact title row: title, a short fact, actions at the right. */
export function PageHeader({ title: text, eyebrow, actions }: { title: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line pb-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <h1 className={title}>{text}</h1>
        {eyebrow && <p className={eyebrowClass}>{eyebrow}</p>}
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
    <span aria-hidden="true" className="block h-2.5 w-full overflow-hidden rounded-full bg-high">
      <span className={`block h-full rounded-full transition-[width] duration-300 ${fill}`} style={{ width: `${pct}%` }} />
    </span>
  );
}
