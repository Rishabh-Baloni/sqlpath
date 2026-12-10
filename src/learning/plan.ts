/** The daily plan: filled from the activity queue, rebuilt only when the evidence changes meaningfully. */
import { AREAS, NOT_YET_COVERED, type AreaId } from '../content/curriculum';
import { MINUTES, RULES } from './config';
import { diagnosticState } from './diagnostic';
import { records, unitStatus, type Content } from './evidence';
import { ids, MAX_PLAN_ITEMS, type LearningEvent, type PlanItem } from './events';
import { theoryToRevise } from './interview';
import { needsAttention } from './mistakes';
import { daysBetween, localDate, startOfDay } from './preferences';
import { activities, essential, situation, type Activity, type Situation } from './recommend';

export const toItem = (a: Activity): PlanItem => ({
  key: a.key, kind: a.kind, title: a.title, reason: a.reason.slice(0, 600), href: a.href, minutes: a.minutes,
  ...(a.exerciseId ? { exerciseId: a.exerciseId } : {}),
  ...(a.unitId ? { unitId: a.unitId } : {}),
});

/** Whether an item has been completed since the given day began. */
export function itemDone(content: Content, events: LearningEvent[], item: PlanItem, since: number): boolean {
  const after = events.filter((e) => e.at >= since);
  if (item.kind === 'diagnostic') return diagnosticState(content, events, null).finished || after.some((e) => e.type === 'diagnostic-end');
  if (item.kind === 'theory') return after.some((e) => e.type === 'archive' && e.archived && e.key === item.key);
  if (item.exerciseId) {
    if (item.kind === 'mastery' || item.kind === 'review') {
      return (records(content, events).get(item.exerciseId)?.assessedAt ?? 0) >= since;
    }
    return after.some((e) => (e.type === 'attempt' && e.exerciseId === item.exerciseId && e.verdict === 'accepted') || (e.type === 'reveal' && e.exerciseId === item.exerciseId));
  }
  return after.some(
    (e) =>
      e.type === 'lesson' && e.unitId === item.unitId &&
      (item.kind === 'reinforce' ? e.stage !== 'idea' && e.stage !== 'practice' : e.stage === 'mistakes' || e.stage === 'practice'),
  );
}

/** Takes activities in order while they fit; always offers at least one. */
function fill(queue: Activity[], budget: number, taken: Set<string>, returning: boolean): PlanItem[] {
  const open = queue.filter((a) => !taken.has(a.key));
  // A little revision belongs in a longer session, or after a long absence.
  const revision = open.find((a) => a.kind === 'revise');
  const mistakes = open.find((a) => a.kind === 'mistakes');
  // One scheduled review that is due follows the main activity; longer sessions or a
  // return after absence also revisit something older.
  const scheduled = open.find((a) => a.key.startsWith('revision:'));
  const warmUp = revision && !scheduled && (returning || budget >= 60) ? [revision] : [];
  const theory = open.find((a) => a.kind === 'theory');
  const closing = [...(mistakes && budget >= 30 ? [mistakes] : []), ...(theory && budget >= 30 ? [theory] : [])];
  const reserved = closing.reduce((n, a) => n + a.minutes, 0);

  const picked: Activity[] = [...warmUp];
  let used = picked.reduce((n, a) => n + a.minutes, 0);
  for (const a of open) {
    if (picked.includes(a) || closing.includes(a) || a.kind === 'revise' || a.kind === 'mistakes' || a.key.startsWith('revision:')) continue;
    if (used + a.minutes > budget - reserved) {
      if (picked.length > warmUp.length) continue;
      // The most important activity is offered even if it is longer than the time available.
    }
    picked.push(a);
    used += a.minutes;
    if (used >= budget - reserved) break;
  }
  if (scheduled && !picked.length) picked.push(scheduled);
  else if (scheduled && budget >= 15) {
    // It takes the place of later work if the day is already full.
    while (picked.length > 1 && used + scheduled.minutes > budget) used -= picked.pop()!.minutes;
    if (used + scheduled.minutes <= budget || budget >= 30) {
      picked.splice(1, 0, scheduled);
      used += scheduled.minutes;
    }
  }
  for (const a of [...closing, ...(budget >= 30 && revision && !warmUp.length ? [revision] : [])]) {
    if (used + a.minutes <= budget && !picked.includes(a)) {
      picked.push(a);
      used += a.minutes;
    }
  }
  return picked.slice(0, MAX_PLAN_ITEMS).map(toItem);
}

// Moving between these happens on any submission and does not warrant a new plan.
const EARLY = new Set(['not_assessed', 'not_started', 'learning', 'practising']);

/** Changes here justify rebuilding the plan. Drafts, runs and single wrong answers are not included. */
function signature(content: Content, events: LearningEvent[], at: Situation): string {
  return JSON.stringify([
    at.preferences, at.focus, [...at.deferred].sort(), [...at.skipped].sort(),
    diagnosticState(content, events, at.preferences.experience).finished,
    at.revisions.filter((r) => r.activity).map((r) => r.skill).sort(),
    at.mistakes.filter(needsAttention).map((g) => g.key).sort(),
    theoryToRevise(events).map((t) => t.topic),
    at.skills.map((s) => [EARLY.has(s.state) ? 'open' : s.state, s.reinforcement.map((r) => `${r.key}:${r.stage}`)]),
  ]).slice(0, 2000);
}

export interface Plan {
  date: string;
  items: (PlanItem & { done: boolean })[];
  signature: string;
  /** True when it differs from what is saved and should be stored. */
  changed: boolean;
  /** Days since the last study before today, when that was a while ago. */
  away: number | null;
}

function lastStudyBefore(events: LearningEvent[], today: number): number {
  return Math.max(0, ...events.flatMap((e) => ((e.type === 'attempt' || e.type === 'lesson' || e.type === 'diagnostic') && e.at < today ? [e.at] : [])));
}

export function dailyPlan(content: Content, events: LearningEvent[], now: number): Plan {
  const date = localDate(now);
  const since = startOfDay(date);
  const at = situation(content, events, now);
  const stored = events.find((e) => e.id === ids.plan(date));
  const saved = stored?.type === 'plan' ? stored : null;
  const mark = signature(content, events, at);
  const last = lastStudyBefore(events, since);
  const gap = last ? daysBetween(localDate(last), date) : null;
  const away = gap !== null && gap >= 2 ? gap : null;
  const done = (item: PlanItem) => itemDone(content, events, item, since);
  const withDone = (items: PlanItem[]) => items.map((i) => ({ ...i, done: done(i) }));

  if (saved && saved.signature === mark) return { date, items: withDone(saved.items), signature: mark, changed: false, away };

  // Finished work stays on today's list. Unfinished work from earlier days is not piled up.
  const finished = saved?.items.filter(done) ?? [];
  const spent = finished.reduce((n, i) => n + i.minutes, 0);
  const queue = activities(content, events, now, at);
  const budget = at.preferences.minutes - spent;
  const returning = away !== null && away >= RULES.longAbsenceDays;
  const taken = new Set(finished.map((i) => i.key));
  const rest =
    budget > 0
      ? fill(queue, budget, taken, returning)
      // Time is used up: only add work that has just become necessary.
      : queue.filter((a) => a.kind === 'reinforce' && !taken.has(a.key)).slice(0, 1).map(toItem);
  return { date, items: withDone([...finished, ...rest]), signature: mark, changed: true, away };
}

/** The next few activities beyond today's plan, for a student who wants to keep going. */
export function extend(content: Content, events: LearningEvent[], now: number, items: PlanItem[]): PlanItem[] {
  const queue = activities(content, events, now);
  const extra = fill(queue, 20, new Set(items.map((i) => i.key)), false);
  return [...items, ...extra].slice(0, MAX_PLAN_ITEMS);
}

export const planEvent = (plan: Pick<Plan, 'date' | 'signature'>, items: PlanItem[], now: number): LearningEvent => ({
  id: ids.plan(plan.date), type: 'plan', at: now, date: plan.date, signature: plan.signature,
  items: items.map((item) => {
    const copy: PlanItem & { done?: boolean } = { ...item };
    delete copy.done;
    return copy;
  }),
});

export interface Outlook {
  daysLeft: number | null;
  availableMinutes: number | null;
  neededMinutes: number;
  /** In priority order. */
  areas: { area: AreaId; minutes: number; fits: 'yes' | 'partly' | 'no' }[];
  notCovered: string[];
}

/** A rough comparison of remaining work with available time. An estimate, never a promise. */
export function outlook(content: Content, events: LearningEvent[], now: number): Outlook {
  const at = situation(content, events, now);
  const available = at.daysLeft === null ? null : Math.max(0, at.daysLeft) * at.preferences.minutes;
  let used = 0;
  const areas: Outlook['areas'] = [];
  for (const { id } of AREAS) {
    const s = at.skills.find((x) => x.area === id)!;
    let minutes = 0;
    if (s.provisionalAt === null) {
      for (const u of content.units.filter((x) => x.area === id)) {
        if (at.close && !essential(u, at.preferences.goal)) continue;
        const known = u.concepts.some((c) => at.concepts[c].families.length);
        if (!known && unitStatus(content, events, u, s, at.records) !== 'done') minutes += MINUTES.lesson + MINUTES.guided;
      }
      minutes += Math.max(0, RULES.independentSolvesNeeded - s.counted.length) * MINUTES.medium + MINUTES.mastery;
    } else if (s.masteredAt === null) {
      minutes = MINUTES.review;
    }
    const fits = available === null || used + minutes <= available ? 'yes' : used < available ? 'partly' : 'no';
    used += minutes;
    areas.push({ area: id, minutes, fits });
  }
  return { daysLeft: at.daysLeft, availableMinutes: available, neededMinutes: used, areas, notCovered: NOT_YET_COVERED };
}
