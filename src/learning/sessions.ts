/** Revision sessions: a short list chosen for the time available, resumable and never locked. */
import { CONCEPT_INFO, CONCEPTS, type ConceptId } from '../content/curriculum';
import { shown } from './concepts';
import { MINUTES, RULES } from './config';
import { rank } from './difficulty';
import type { Content } from './evidence';
import { ids, MAX_SESSION_ITEMS, type LearningEvent, type PlanItem } from './events';
import { needsAttention } from './mistakes';
import { itemDone, toItem } from './plan';
import { activities, essential, situation, type Activity } from './recommend';
import { freshness, mistakeStep, pickProblem } from './revision';

export type SessionMode = 'revision' | 'interview';
export const SESSION_LENGTHS = [
  { minutes: 10, label: 'Quick (about 10 minutes)' },
  { minutes: 15, label: 'Focused (about 15 minutes)' },
  { minutes: 30, label: 'Standard (about 30 minutes)' },
  { minutes: 60, label: 'Extended (about 60 minutes)' },
];

/** The length that fits the daily time (at most 30 minutes), in interview mode when the date is near. */
export function suggestSession(dailyMinutes: number, close: boolean): { mode: SessionMode; minutes: number } {
  const fits = SESSION_LENGTHS.filter((l) => l.minutes <= Math.min(dailyMinutes, 30));
  return { mode: close ? 'interview' : 'revision', minutes: fits.at(-1)?.minutes ?? SESSION_LENGTHS[0].minutes };
}

type Session = Extract<LearningEvent, { type: 'session' }>;

/** Every candidate for a session, most important first. */
function candidates(content: Content, events: LearningEvent[], now: number, mode: SessionMode): Activity[] {
  const at = situation(content, events, now);
  const queue = activities(content, events, now, at);
  const recurring = at.mistakes.filter(needsAttention).flatMap((g) => {
    const step = mistakeStep(content, events, at.records, g);
    return step ? [step] : [];
  });
  const formal = queue.filter((a) => a.kind === 'review');
  const reinforcement = queue.filter((a) => a.key.startsWith('reinforce:'));
  const reviews = (overdue: boolean) =>
    at.revisions.flatMap((r) => (r.activity && (r.status === 'overdue') === overdue ? [r.activity] : []));
  const weakIdeas = (Object.keys(CONCEPT_INFO) as ConceptId[]).filter(
    (c) => at.concepts[c].gap || at.concepts[c].status === 'needs_reinforcement',
  );
  const weak = weakIdeas.flatMap((c): Activity[] => {
    const found = pickProblem(at.records, [c], now);
    if (!found) return [];
    const state = freshness(found);
    return [{
      key: `weak:${c}`, kind: state === 'unseen' || state === 'attempted' ? 'independent' : 'revise', exerciseId: found.exercise.id,
      title: 'Practise a weaker area', reason: `Your work suggests "${CONCEPTS[c]}" is not secure yet.`,
      minutes: MINUTES[found.exercise.difficulty], href: `/exercise/${found.exercise.id}/`,
    }];
  });

  const spread = (concepts: ConceptId[]) => new Set(concepts.map((c) => CONCEPT_INFO[c].skill)).size;
  // Unseen independent problems on ideas already met: mixed ones first, then the shortest.
  const mixed = [...at.records.values()]
    .filter((r) => r.exercise.role === 'independent' && freshness(r) === 'unseen' && r.exercise.concepts.some((c) => shown(at.concepts[c])))
    .sort((a, b) => spread(b.exercise.concepts) - spread(a.exercise.concepts) || rank(a.exercise) - rank(b.exercise))
    .map((r): Activity => ({
      key: `mixed:${r.exercise.id}`, kind: 'mixed', areaId: r.exercise.area, exerciseId: r.exercise.id,
      title: 'Mixed problem', reason: 'Work out which ideas it needs; that is part of the practice.',
      minutes: MINUTES[r.exercise.difficulty], href: `/exercise/${r.exercise.id}/`,
    }));
  const older = queue.filter((a) => a.key.startsWith('revise:'));
  // Worked mistakes from central lessons, for when there is little history to work from.
  const explanations = content.units
    .filter((u) => essential(u, at.preferences.goal) && !events.some((e) => e.type === 'lesson' && e.unitId === u.id && e.stage === 'mistakes'))
    .map((u): Activity => ({
      key: `explain:${u.id}`, kind: 'reinforce', areaId: u.area, unitId: u.id, title: `Common mistakes: ${u.title}`,
      reason: 'A frequent source of wrong answers.', minutes: MINUTES.reinforce, href: `/learn/${u.id}/#mistakes`,
    }));

  const list =
    mode === 'interview'
      ? [...recurring, ...reinforcement, ...weak, ...formal, ...reviews(true), ...reviews(false), ...mixed, ...explanations, ...older]
      : [...reviews(true), ...recurring, ...reinforcement, ...weak, ...formal, ...reviews(false), ...mixed, ...older];
  return list.filter((a) => !at.deferred.has(a.key));
}

/** Takes candidates in order while they fit. At least one is offered if anything exists. */
export function buildSession(content: Content, events: LearningEvent[], now: number, mode: SessionMode, minutes: number): PlanItem[] {
  const picked: Activity[] = [];
  const taken = new Set<string>();
  let used = 0;
  for (const a of candidates(content, events, now, mode)) {
    const target = a.exerciseId ?? a.href;
    if (taken.has(target) || taken.has(a.key)) continue;
    if (used + a.minutes > minutes) continue;
    taken.add(target).add(a.key);
    picked.push(a);
    used += a.minutes;
    if (picked.length === MAX_SESSION_ITEMS) break;
  }
  if (!picked.length) {
    const first = candidates(content, events, now, mode)[0];
    if (first) picked.push(first);
  }
  return picked.map(toItem);
}

export const sessionEvent = (mode: SessionMode, minutes: number, items: PlanItem[], started: number, ended = false): Session => ({
  id: ids.session(started), type: 'session', at: started, started, mode, minutes, items, ended,
});

/** The most recently started session that has not been ended. */
export function openSession(events: LearningEvent[]): Session | null {
  const latest = events.filter((e): e is Session => e.type === 'session').sort((a, b) => b.started - a.started)[0];
  return latest && !latest.ended ? latest : null;
}

/** An item is finished by solving it, opening its solution, or using up the tries. */
export function sessionProgress(content: Content, events: LearningEvent[], session: Session) {
  return session.items.map((item) => {
    const wrong = events.filter(
      (e) => e.type === 'attempt' && e.exerciseId === item.exerciseId && e.verdict === 'wrong_answer' && e.at >= session.started,
    ).length;
    return { ...item, done: itemDone(content, events, item, session.started) || (!!item.exerciseId && wrong >= RULES.assessmentTries) };
  });
}
