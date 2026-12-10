/** Pure derivation of skill states from history. No React, storage or clock access. */
import { AREAS, area as areaOf, CONCEPT_INFO, type AreaId, type ConceptId } from '../content/curriculum';
import { demonstrates } from './demonstrates';
import type { DiagnosticItem, Ladder } from '../content/diagnostic';
import type { Exercise, Unit } from '../content/types';
import { diagnose, suspects, type WrongAnswer } from './attribution';
import { FORMAL_STEPS, INTERVAL_DAYS, RULES } from './config';
import { rank } from './difficulty';
import type { LearningEvent } from './events';

export interface Content {
  exercises: Exercise[];
  units: Unit[];
  diagnostic: DiagnosticItem[];
  ladders: Ladder[];
  quiz?: { id: string; concept?: ConceptId }[];
}

export interface ExerciseRecord {
  exercise: Exercise;
  wrong: number;
  /** All graded submissions, including ones that did not run. */
  submissions: number;
  hintLevel: 0 | 1 | 2 | 3;
  revealed: boolean;
  /** The solution has been opened at any time, including after solving. */
  solutionSeen: boolean;
  /** First accepted submission only; later ones add nothing. */
  solvedAt: number | null;
  solvedUnaided: boolean;
  start: { at: number; purpose: 'mastery' | 'review' | 'none' } | null;
  /** Time the problem became a struggle, if it did. */
  struggledAt: number | null;
  assessment: 'passed' | 'failed' | null;
  assessedAt: number | null;
  /** Shown at least once. */
  opened: boolean;
  /** Wrong answers given before solving. */
  wrongAnswers: WrongAnswer[];
  /** Accepted unaided SQL, kept to see which optional techniques it used. */
  solution: string | null;
  /** Every accepted query written before any help was opened, including later repeats. */
  unaided: string[];
  lastAt: number | null;
}

export interface Reinforcement {
  exerciseId: string;
  unitId: string;
  concepts: ConceptId[];
  since: number;
  stage: 'lesson' | 'guided' | 'independent';
  /** Exercise to do at the guided or independent stage. */
  nextExerciseId?: string;
  /** Stable name of this episode. */
  key: string;
  /** The evidence could not narrow down which concept is the problem. */
  uncertain: boolean;
  /** Lesson mistake worth looking at first. */
  mistakeId?: string;
  /** Number of different problems that pointed here. */
  problems: number;
}

export type SkillState =
  | 'not_assessed'
  | 'learning'
  | 'practising'
  | 'needs_reinforcement'
  | 'eligible'
  | 'provisional'
  | 'revision_due'
  | 'mastered';

export interface Skill {
  area: AreaId;
  state: SkillState;
  /** Unaided solves that count towards the mastery challenge. */
  counted: string[];
  covered: ConceptId[];
  missing: ConceptId[];
  assisted: number;
  reinforcement: Reinforcement[];
  provisionalAt: number | null;
  reviewDueAt: number | null;
  masteredAt: number | null;
  /** Unused reserved challenges remaining. */
  masteryLeft: string[];
  reviewLeft: string[];
  /** A challenge is needed but no fresh one is left. Progress is kept. */
  exhausted: 'mastery' | 'review' | null;
}

// Within one millisecond, help sorts before answers: the cautious reading.
const ORDER: Partial<Record<LearningEvent['type'], number>> = { open: 0, start: 1, hint: 2, reveal: 3, attempt: 5 };
export const order = (e: LearningEvent) => ORDER[e.type] ?? 4;

const isAssessment = (e: Exercise) => e.role === 'mastery' || e.role === 'review';

export function records(content: Content, events: LearningEvent[]): Map<string, ExerciseRecord> {
  const map = new Map<string, ExerciseRecord>(
    content.exercises.map((exercise) => [
      exercise.id,
      {
        exercise, wrong: 0, submissions: 0, hintLevel: 0, revealed: false, solutionSeen: false, solvedAt: null,
        solvedUnaided: false, start: null, struggledAt: null, assessment: null, assessedAt: null,
        opened: false, wrongAnswers: [], solution: null, unaided: [], lastAt: null,
      },
    ]),
  );
  const ordered = [...events].sort((a, b) => a.at - b.at || order(a) - order(b) || a.id.localeCompare(b.id));
  const helped = new Set<string>();

  for (const event of ordered) {
    if (!('exerciseId' in event)) continue;
    const r = map.get(event.exerciseId);
    if (!r) continue; // content was removed
    r.opened = true;
    if (event.type === 'open') continue;
    r.lastAt = event.at;
    // An answer to an earlier version of the problem is history, not evidence about this one.
    if (event.type === 'attempt' && event.version !== r.exercise.version) {
      r.submissions++;
      continue;
    }
    // A repeat can show a technique the first answer avoided, but not once help has been opened.
    if (event.type === 'attempt' && event.verdict === 'accepted' && !r.solutionSeen && r.hintLevel === 0 && !helped.has(r.exercise.id)) {
      r.unaided.push(event.sql);
    }
    if (event.type === 'hint' || event.type === 'reveal') helped.add(r.exercise.id);
    const assessed = isAssessment(r.exercise);
    const fail = () => {
      if (assessed && !r.assessment && r.solvedAt === null) {
        r.assessment = 'failed';
        r.assessedAt = event.at;
      }
    };
    if (event.type === 'start') {
      r.start ??= { at: event.at, purpose: event.purpose };
    } else if (event.type === 'hint') {
      if (r.solvedAt !== null) continue; // help after solving changes nothing
      r.hintLevel = Math.max(r.hintLevel, event.level) as 1 | 2 | 3;
      fail();
    } else if (event.type === 'reveal') {
      r.solutionSeen = true;
      if (r.solvedAt !== null) continue;
      r.revealed = true;
      fail();
    } else {
      r.submissions++;
      if (r.solvedAt !== null) continue;
      if (event.verdict === 'accepted') {
        r.solvedAt = event.at;
        r.solvedUnaided = r.hintLevel === 0 && !r.revealed;
        if (r.solvedUnaided) r.solution = event.sql;
        if (assessed && !r.assessment) {
          r.assessment = r.solvedUnaided ? 'passed' : 'failed';
          r.assessedAt = event.at;
        }
      } else if (event.verdict === 'wrong_answer') {
        r.wrong++;
        r.wrongAnswers.push({ at: event.at, failed: event.failed, sql: event.sql, diff: event.diff });
        if (!assessed && r.wrong === RULES.struggleAfter) r.struggledAt = event.at;
        if (assessed && r.wrong >= RULES.assessmentTries) fail();
      }
    }
  }
  return map;
}

const practice = (r: ExerciseRecord) => r.exercise.role === 'guided' || r.exercise.role === 'independent';
/** True unless the concept names a construct that none of the unaided answers used. */
export const used = (r: ExerciseRecord, concept: ConceptId) => r.unaided.some((sql) => demonstrates(concept, sql));
const untouched = (r: ExerciseRecord) => r.solvedAt === null && !r.revealed;
const shares = (a: Exercise, concepts: ConceptId[]) => a.concepts.some((c) => concepts.includes(c));

interface Episode {
  key: string;
  source: ExerciseRecord;
  since: number;
  concepts: ConceptId[];
  uncertain: boolean;
  mistakeId?: string;
  unitId: string;
  problems: number;
}

/**
 * Where a struggle stands: review the lesson part, then a different guided
 * problem, then an independent one. Stages with no problem left are skipped,
 * so nobody gets stuck.
 */
function followUp(
  episode: Episode,
  all: ExerciseRecord[],
  events: LearningEvent[],
): { open: Reinforcement | null; resolvedAt: number } {
  const { source, since, concepts, unitId } = episode;
  // Solving the same practice problem unaided settles it.
  if (practice(source) && source.solvedUnaided && source.solvedAt! > since) {
    return { open: null, resolvedAt: source.solvedAt! };
  }
  const others = all
    .filter((r) => practice(r) && r !== source && shares(r.exercise, concepts))
    .sort(
      (a, b) =>
        Number(b.exercise.unit === unitId) - Number(a.exercise.unit === unitId) ||
        Number(b.exercise.area === source.exercise.area) - Number(a.exercise.area === source.exercise.area) ||
        rank(a.exercise) - rank(b.exercise),
    );
  const base = {
    key: episode.key, exerciseId: source.exercise.id, unitId, concepts, since,
    uncertain: episode.uncertain, mistakeId: episode.mistakeId, problems: episode.problems,
  };
  const reviewed = events.filter(
    (e) => e.type === 'lesson' && e.unitId === unitId && e.at > since && e.stage !== 'idea' && e.stage !== 'practice',
  );
  if (!reviewed.length) return { open: { ...base, stage: 'lesson' }, resolvedAt: 0 };
  let resolvedAt = Math.min(...reviewed.map((e) => e.at));

  const solvedAfter = others.filter((r) => r.solvedAt !== null && r.solvedAt > since);
  const independentDone = solvedAfter.filter((r) => r.exercise.role === 'independent' && r.solvedUnaided);
  const guidedNext = others.find((r) => r.exercise.role === 'guided' && untouched(r));
  const independentNext = others.find((r) => r.exercise.role === 'independent' && untouched(r));

  if (!solvedAfter.length) {
    const next = guidedNext ?? independentNext;
    if (next) return { open: { ...base, stage: guidedNext ? 'guided' : 'independent', nextExerciseId: next.exercise.id }, resolvedAt: 0 };
  } else {
    resolvedAt = Math.max(resolvedAt, Math.min(...solvedAfter.map((r) => r.solvedAt!)));
  }
  if (independentDone.length) {
    return { open: null, resolvedAt: Math.max(resolvedAt, Math.min(...independentDone.map((r) => r.solvedAt!))) };
  }
  if (independentNext) {
    return { open: { ...base, stage: 'independent', nextExerciseId: independentNext.exercise.id }, resolvedAt: 0 };
  }
  return { open: null, resolvedAt };
}

const teaches = (content: Content, mistakeId: string | undefined, areaId: AreaId) =>
  content.units.find((u) => u.area === areaId && u.mistakes.some((m) => m.id === mistakeId));

function episodeFor(content: Content, source: ExerciseRecord, since: number): Episode {
  const found = diagnose(source.exercise, source.wrongAnswers, content.units);
  const area = source.exercise.area!;
  // A named mistake says where to look; otherwise the lesson of the suspected concept, or of the problem.
  const mistakeUnit = teaches(content, found.mistakeId, area);
  const unitId = mistakeUnit?.id ?? (found.uncertain ? source.exercise.unit! : CONCEPT_INFO[found.concepts[0]].unit);
  return {
    key: source.exercise.id, source, since, unitId, problems: 1,
    concepts: found.concepts, uncertain: found.uncertain, mistakeId: mistakeUnit ? found.mistakeId : undefined,
  };
}

/** The same concept going wrong on different problems, each below the single-problem threshold. */
function repeatedAcrossProblems(content: Content, mine: ExerciseRecord[], skip: Set<ConceptId>): Episode[] {
  const byConcept = new Map<ConceptId, { record: ExerciseRecord; at: number }[]>();
  for (const record of mine) {
    if (!practice(record) || record.struggledAt !== null) continue;
    for (const w of record.wrongAnswers) {
      for (const c of suspects(record.exercise, w.failed)) {
        byConcept.set(c, [...(byConcept.get(c) ?? []), { record, at: w.at }]);
      }
    }
  }
  const episodes: Episode[] = [];
  for (const [concept, all] of byConcept) {
    if (skip.has(concept)) continue;
    // Only mistakes made since the concept was last shown without help.
    const shownAt = Math.max(0, ...mine.filter((r) => r.solvedUnaided && r.exercise.concepts.includes(concept)).map((r) => r.solvedAt!));
    const recent = all.filter((x) => x.at > shownAt).sort((a, b) => a.at - b.at);
    const problems = new Set(recent.map((x) => x.record.exercise.id)).size;
    if (recent.length < RULES.conceptStruggle || problems < 2) continue;
    const latest = recent[recent.length - 1].record;
    const own = diagnose(latest.exercise, latest.wrongAnswers, content.units);
    const mistakeUnit = teaches(content, own.mistakeId, latest.exercise.area!);
    const unitId = CONCEPT_INFO[concept].unit;
    episodes.push({
      key: `concept:${concept}`, source: latest, since: recent[RULES.conceptStruggle - 1].at, concepts: [concept],
      uncertain: false, mistakeId: mistakeUnit?.id === unitId ? own.mistakeId : undefined, unitId, problems,
    });
  }
  return episodes;
}

export function skill(
  content: Content,
  events: LearningEvent[],
  areaId: AreaId,
  now: number,
  map = records(content, events),
): Skill {
  const definition = areaOf(areaId);
  const mine = [...map.values()].filter((r) => r.exercise.area === areaId);
  const unitIds = new Set(content.units.filter((u) => u.area === areaId).map((u) => u.id));

  const unaided = mine.filter((r) => practice(r) && r.solvedUnaided);
  const independent = unaided.filter((r) => r.exercise.role === 'independent');
  const guided = unaided.filter((r) => r.exercise.role === 'guided');
  const independentLeft = mine.some((r) => r.exercise.role === 'independent' && untouched(r));
  const counted = [...independent, ...(independentLeft ? guided.slice(0, RULES.guidedCounted) : guided)].map(
    (r) => r.exercise.id,
  );
  const covered = definition.concepts.filter((c) => unaided.some((r) => r.exercise.concepts.includes(c) && used(r, c)));
  const missing = definition.required.filter((c) => !covered.includes(c));
  const eligible = counted.length >= RULES.independentSolvesNeeded && missing.length === 0;

  const passedMastery = mine
    .filter((r) => r.exercise.role === 'mastery' && r.assessment === 'passed' && r.start?.purpose === 'mastery')
    .map((r) => r.assessedAt!);
  const provisionalAt = passedMastery.length ? Math.min(...passedMastery) : null;

  const reinforcement: Reinforcement[] = [];
  let lastReviewRecovery = 0;
  const everyone = [...map.values()];
  const episodes: Episode[] = [];
  for (const r of mine) {
    const since = isAssessment(r.exercise)
      ? r.assessment === 'failed' && r.start && r.start.purpose !== 'none' ? r.assessedAt : null
      : r.struggledAt;
    if (since !== null) episodes.push(episodeFor(content, r, since));
  }
  episodes.push(...repeatedAcrossProblems(content, mine, new Set(episodes.flatMap((e) => (e.uncertain ? [] : e.concepts)))));
  for (const episode of episodes) {
    const result = followUp(episode, everyone, events);
    if (result.open) reinforcement.push(result.open);
    else if (episode.source.exercise.role === 'review') lastReviewRecovery = Math.max(lastReviewRecovery, result.resolvedAt);
  }
  reinforcement.sort((a, b) => a.since - b.since);

  const passedReview = mine
    .filter(
      (r) =>
        r.exercise.role === 'review' && r.assessment === 'passed' && r.start?.purpose === 'review' &&
        provisionalAt !== null && r.assessedAt! >= provisionalAt + RULES.reviewDelayMs,
    )
    .map((r) => r.assessedAt!)
    .sort((a, b) => a - b);
  const masteredAt = passedReview.length ? passedReview[0] : null;

  // Problems whose reasoning has not been met before come first.
  const metFamilies = new Set(everyone.filter((r) => !unseen(r)).map((r) => r.exercise.family));
  const unused = (role: 'mastery' | 'review') =>
    mine
      .filter((r) => r.exercise.role === role && unseen(r))
      .sort((a, b) => Number(metFamilies.has(a.exercise.family)) - Number(metFamilies.has(b.exercise.family)));
  /** Opened while it counted and not yet decided: still the one to finish. */
  const open = (role: 'mastery' | 'review') =>
    mine.filter((r) => r.exercise.role === role && r.start?.purpose === role && !r.assessment);
  const left = (role: 'mastery' | 'review') => [...open(role), ...unused(role)].map((r) => r.exercise.id);

  // Formal checks space out after each pass, while fresh problems remain.
  let reviewDueAt: number | null = null;
  if (provisionalAt !== null) {
    const lastPass = passedReview.at(-1);
    if (lastPass === undefined || lastReviewRecovery > lastPass) {
      reviewDueAt = Math.max(provisionalAt, lastReviewRecovery) + RULES.reviewDelayMs;
    } else if (left('review').length) {
      const step = FORMAL_STEPS[Math.min(passedReview.length, FORMAL_STEPS.length) - 1];
      reviewDueAt = lastPass + INTERVAL_DAYS[step] * RULES.reviewDelayMs;
    }
  }

  const diagnosed = events.some((e) => e.type === 'diagnostic' && content.diagnostic.find((d) => d.id === e.itemId)?.area === areaId);
  const touched =
    diagnosed ||
    mine.some((r) => r.submissions || r.hintLevel || r.revealed || r.start) ||
    events.some((e) => e.type === 'lesson' && unitIds.has(e.unitId));

  let state: SkillState;
  if (!touched) state = 'not_assessed';
  else if (reinforcement.length) state = 'needs_reinforcement';
  else if (masteredAt !== null) state = 'mastered';
  else if (provisionalAt !== null) state = now >= reviewDueAt! ? 'revision_due' : 'provisional';
  else if (eligible) state = 'eligible';
  else if (mine.some((r) => r.submissions)) state = 'practising';
  else state = 'learning';

  return {
    area: areaId, state, counted, covered, missing,
    assisted: mine.filter((r) => practice(r) && r.solvedAt !== null && !r.solvedUnaided).length,
    reinforcement, provisionalAt, reviewDueAt, masteredAt,
    masteryLeft: left('mastery'), reviewLeft: left('review'),
    exhausted:
      provisionalAt === null
        ? !left('mastery').length ? 'mastery' : null
        : !left('review').length ? 'review' : null,
  };
}

export const skills = (content: Content, events: LearningEvent[], now: number): Skill[] => {
  const map = records(content, events);
  return AREAS.map((a) => skill(content, events, a.id, now, map));
};

/** Whether opening this reserved challenge now could count. */
export function startPurpose(content: Content, events: LearningEvent[], exercise: Exercise, now: number) {
  if (!isAssessment(exercise)) return 'none';
  const current = skill(content, events, exercise.area!, now);
  if (exercise.role === 'mastery') {
    return current.state === 'eligible' && current.provisionalAt === null ? 'mastery' : 'none';
  }
  return reviewIsDue(current, now) ? 'review' : 'none';
}

/** A formal retention check may count now. Mastered areas are re-checked at longer intervals. */
export const reviewIsDue = (s: Skill, now: number) =>
  s.state === 'revision_due' || (s.state === 'mastered' && s.reviewDueAt !== null && now >= s.reviewDueAt);

/** Never shown, attempted or revealed: the only problems that can be called unfamiliar. */
export const unseen = (r: ExerciseRecord) => !r.opened && !r.start && !r.submissions && !r.revealed && !r.hintLevel;

export type UnitStatus = 'not_started' | 'in_progress' | 'practice' | 'done' | 'reinforce';

export function unitStatus(content: Content, events: LearningEvent[], unit: Unit, current: Skill, map: Map<string, ExerciseRecord>): UnitStatus {
  if (current.reinforcement.some((r) => r.unitId === unit.id)) return 'reinforce';
  const own = [...map.values()].filter((r) => r.exercise.unit === unit.id && practice(r));
  const visited = new Set(events.flatMap((e) => (e.type === 'lesson' && e.unitId === unit.id ? [e.stage] : [])));
  if (own.some((r) => r.solvedUnaided)) return 'done';
  if (LESSON_STAGES.every((s) => visited.has(s))) {
    return own.some((r) => r.solvedAt !== null) ? 'done' : 'practice';
  }
  return visited.size || own.some((r) => r.submissions) ? 'in_progress' : 'not_started';
}

/** Stages that make a lesson read; practice is judged by exercises instead. */
export const LESSON_STAGES = ['idea', 'demo', 'try', 'mistakes'] as const;
