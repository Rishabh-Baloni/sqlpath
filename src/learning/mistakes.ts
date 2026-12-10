/** The mistake notebook, derived from graded submissions. Runs are never recorded, so never appear. */
import { areaOfConcept, type AreaId } from '../content/curriculum';
import type { Exercise } from '../content/types';
import { RULES } from './config';
import { demonstrates } from './demonstrates';
import { order, type Content } from './evidence';
import type { LearningEvent } from './events';
import { classify, type Classification } from './taxonomy';

type Attempt = Extract<LearningEvent, { type: 'attempt' }>;

export type MistakeStatus = 'new' | 'recurring' | 'reinforcing' | 'improved' | 'resolved' | 'recurred';

export interface Occurrence {
  attempt: Attempt;
  exercise: Exercise;
}

export interface MistakeGroup extends Classification {
  area: AreaId | undefined;
  /** Newest first, including repeats of the same query. */
  occurrences: Occurrence[];
  /** Different problems affected. */
  exercises: string[];
  /** Different incorrect queries: resubmitting the same text adds nothing. */
  distinct: number;
  firstAt: number;
  lastAt: number;
  status: MistakeStatus;
  /** Times it came back after independent success. */
  recurrences: number;
  reinforcedAt: number | null;
  improvedAt: number | null;
  resolvedAt: number | null;
  archived: boolean;
}

const normalise = (sql: string) =>
  sql
    .replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ')
    .split(/('(?:[^']|'')*')/)
    .map((part, i) => (i % 2 ? part : part.toLowerCase().replace(/\s+/g, ' ')))
    .join('')
    .replace(/[\s;]+$/, '')
    .trim();

interface Solve {
  at: number;
  exercise: Exercise;
  sql: string;
  /** No hint or solution had ever been opened on it. */
  unaided: boolean;
}

export function mistakes(content: Content, events: LearningEvent[]): MistakeGroup[] {
  const exercises = new Map(content.exercises.map((e) => [e.id, e]));
  const ordered = [...events].sort((a, b) => a.at - b.at || order(a) - order(b));
  const groups = new Map<string, { info: Classification; occurrences: Occurrence[] }>();
  const solves: Solve[] = [];
  const helped = new Set<string>();

  for (const event of ordered) {
    if (!('exerciseId' in event)) continue;
    const exercise = exercises.get(event.exerciseId);
    if (!exercise) continue;
    if (event.type === 'hint' || event.type === 'reveal') helped.add(exercise.id);
    if (event.type !== 'attempt' || event.version !== exercise.version) continue;
    if (event.verdict === 'accepted') solves.push({ at: event.at, exercise, sql: event.sql, unaided: !helped.has(exercise.id) });
    if (event.verdict !== 'wrong_answer') continue; // syntax and engine problems are not misconceptions
    const info = classify(exercise, content.units, event);
    const group = groups.get(info.key) ?? { info, occurrences: [] };
    // Seen in the query itself on any occasion makes the pattern identified.
    if (info.certainty === 'identified') group.info = info;
    group.occurrences.push({ attempt: event, exercise });
    groups.set(info.key, group);
  }

  const lessonVisits = events.flatMap((e) => (e.type === 'lesson' && e.stage !== 'idea' ? [e] : []));
  const archives = new Map(events.flatMap((e) => (e.type === 'archive' ? [[e.key, e] as const] : [])));

  return [...groups.values()].map(({ info, occurrences }) => {
    const affected = [...new Set(occurrences.map((o) => o.exercise.id))];
    const times = occurrences.map((o) => o.attempt.at);
    const firstAt = Math.min(...times);
    const lastAt = Math.max(...times);
    const own = occurrences[0].exercise;
    const relevant = (e: Exercise) =>
      info.concept ? e.concepts.includes(info.concept) : own.concepts.some((c) => e.concepts.includes(c)) && e.area === own.area;
    // Independent evidence: unaided, not guided, and (for a pattern) a problem it did not occur on.
    const independent = solves.filter(
      (s) => s.unaided && s.exercise.role !== 'guided' && relevant(s.exercise) && (!info.concept || demonstrates(info.concept, s.sql)) && (!info.concept || !affected.includes(s.exercise.id)),
    );
    const after = independent.filter((s) => s.at > lastAt);
    const improvedAt = after.length ? after[0].at : null;
    const confirmed = after.find((s) => s.exercise.id !== after[0].exercise.id && s.at >= after[0].at + RULES.reviewDelayMs);
    const sorted = [...times].sort((a, b) => a - b);
    const recurrences = sorted.filter((t, i) => i > 0 && independent.some((s) => s.at > sorted[i - 1] && s.at < t)).length;
    const reinforced = [
      ...lessonVisits.filter((v) => v.unitId === info.unitId && v.at > lastAt).map((v) => v.at),
      ...solves.filter((s) => s.at > lastAt && s.exercise.role === 'guided' && relevant(s.exercise)).map((s) => s.at),
    ];
    const reinforcedAt = reinforced.length ? Math.min(...reinforced) : null;
    const status: MistakeStatus =
      confirmed ? 'resolved'
      : improvedAt !== null ? 'improved'
      : reinforcedAt !== null ? 'reinforcing'
      : recurrences ? 'recurred'
      : affected.length > 1 ? 'recurring'
      : 'new';
    const archive = archives.get(info.key);
    return {
      ...info,
      area: info.concept ? areaOfConcept(info.concept) : own.area,
      occurrences: [...occurrences].reverse(),
      exercises: affected,
      distinct: new Set(occurrences.map((o) => `${o.exercise.id}\n${normalise(o.attempt.sql)}`)).size,
      firstAt,
      lastAt,
      status,
      recurrences,
      reinforcedAt,
      improvedAt,
      resolvedAt: confirmed?.at ?? null,
      // A mistake made again after archiving comes back into view.
      archived: !!archive?.archived && archive.at >= lastAt,
    };
  }).sort((a, b) => priority(a) - priority(b) || b.lastAt - a.lastAt);
}

const ORDER_OF: Record<MistakeStatus, number> = { recurred: 0, recurring: 1, reinforcing: 2, new: 3, improved: 4, resolved: 5 };
const priority = (g: Pick<MistakeGroup, 'status' | 'certainty'>) => ORDER_OF[g.status] * 10 + (g.certainty === 'uncertain' ? 1 : 0);

/** Patterns the mentor should act on: seen on more than one problem, or back again, and not yet improved. */
export const needsAttention = (g: MistakeGroup) =>
  g.certainty !== 'uncertain' && g.improvedAt === null && (g.exercises.length > 1 || g.recurrences > 0);
