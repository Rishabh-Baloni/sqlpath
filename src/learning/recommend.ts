/**
 * One ranked queue of activities. Its head is the mentor's recommendation and
 * the daily plan is filled from it, so the two cannot disagree.
 */
import { area as areaOf, CONCEPT_INFO, CONCEPTS, type AreaId, type ConceptId } from '../content/curriculum';
import type { Exercise, Unit } from '../content/types';
import { conceptEvidence, shown, type ConceptEvidence } from './concepts';
import { MINUTES, RULES } from './config';
import { diagnosticState } from './diagnostic';
import { theoryToRevise } from './interview';
import { rank } from './difficulty';
import { missingFromElsewhere, unitNeeds } from './prerequisites';
import { records, reviewIsDue, skills, unitStatus, unseen, type Content, type ExerciseRecord, type Reinforcement, type Skill } from './evidence';
import type { LearningEvent, LessonStage } from './events';
import { mistakes, needsAttention, type MistakeGroup } from './mistakes';
import { daysLeft, preferencesFrom } from './preferences';
import { mistakeStep, revisionItems, type RevisionItem } from './revision';
import { schedules } from './schedule';

export type ActivityKind =
  | 'diagnostic' | 'reinforce' | 'review' | 'resume' | 'lesson' | 'continue_lesson' | 'guided'
  | 'independent' | 'harder' | 'mixed' | 'mastery' | 'revise' | 'mistakes' | 'wait' | 'theory';

export interface Activity {
  /** Stable name, used for "not today" and for plan items. */
  key: string;
  kind: ActivityKind;
  areaId?: AreaId;
  unitId?: string;
  exerciseId?: string;
  stage?: LessonStage;
  title: string;
  /** Why this was chosen. */
  reason: string;
  /** What was seen in the student's work, and what it may mean. */
  observed?: string;
  meaning?: string;
  minutes: number;
  href: string;
}

const names = (concepts: readonly ConceptId[]) => concepts.map((c) => CONCEPTS[c]).join(', ');
const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const solvable = (r: ExerciseRecord) => r.solvedAt === null && !r.revealed;
const practice = (r: ExerciseRecord) => r.exercise.role === 'guided' || r.exercise.role === 'independent';

type Draft = Omit<Activity, 'href' | 'minutes'> & { minutes?: number; anchor?: string };

function activity(d: Draft, exercise?: Exercise): Activity {
  const { anchor, ...rest } = d;
  const kind = d.kind;
  const minutes =
    d.minutes ??
    (kind === 'lesson' || kind === 'continue_lesson' || kind === 'guided' || kind === 'mastery' || kind === 'review' || kind === 'revise' || kind === 'mistakes' || kind === 'diagnostic'
      ? MINUTES[kind]
      : exercise ? MINUTES[exercise.difficulty] : MINUTES.reinforce);
  const href =
    kind === 'diagnostic' ? '/diagnostic/'
    : d.exerciseId ? `/exercise/${d.exerciseId}/${kind === 'revise' ? '#revise' : ''}`
    : d.unitId ? `/learn/${d.unitId}/${anchor ?? d.stage ? `#${anchor ?? d.stage}` : ''}`
    : '';
  return { ...rest, minutes, href };
}

export interface Situation {
  skills: Skill[];
  records: Map<string, ExerciseRecord>;
  concepts: Record<ConceptId, ConceptEvidence>;
  preferences: ReturnType<typeof preferencesFrom>;
  daysLeft: number | null;
  close: boolean;
  focus: AreaId | null;
  deferred: Set<string>;
  skipped: Set<string>;
  mistakes: MistakeGroup[];
  revisions: RevisionItem[];
}

// Recommendation, plan and outlook all start from this on one render. History
// arrays are never changed in place, so the array itself identifies the history.
const recent = new WeakMap<LearningEvent[], { content: Content; now: number; value: Situation }>();

export function situation(content: Content, events: LearningEvent[], now: number): Situation {
  const found = recent.get(events);
  if (found && found.content === content && found.now === now) return found.value;
  const value = derive(content, events, now);
  recent.set(events, { content, now, value });
  return value;
}

function derive(content: Content, events: LearningEvent[], now: number): Situation {
  const all = skills(content, events, now);
  const map = records(content, events);
  const preferences = preferencesFrom(events);
  const left = daysLeft(preferences, now);
  const focus = events.find((e) => e.type === 'focus');
  const groups = mistakes(content, events);
  return {
    mistakes: groups,
    revisions: revisionItems(content, map, schedules(content, events), groups, preferences.deadline, now),
    skills: all,
    records: map,
    concepts: conceptEvidence(content, events, map, all),
    preferences,
    daysLeft: left,
    close: left !== null && left >= 0 && left <= RULES.closeDeadlineDays,
    focus: focus?.type === 'focus' ? focus.area : null,
    deferred: new Set(events.flatMap((e) => (e.type === 'defer' && e.until > now ? [e.key] : []))),
    skipped: new Set(events.flatMap((e) => (e.type === 'skip' ? [e.unitId] : []))),
  };
}

/** Lessons that matter most when time is short. The goal adds one. */
export function essential(unit: Unit, goal: string | null): boolean {
  if (unit.id === 'select-basics') return false;
  if (unit.id === 'conditional') return goal === 'analyst';
  if (unit.id === 'on-where') return goal === 'software' || goal === 'engineer';
  if (unit.id === 'logical-order' || unit.id === 'recursive-cte' || unit.id === 'pattern-structures') return false;
  return true;
}

type Trend = 'up' | 'down' | 'flat';

/** Syntax errors and unfinished runs say nothing here: only wrong results and unaided solves do. */
function trend(mine: ExerciseRecord[]): Trend {
  const recent = mine
    .filter((r) => practice(r) && (r.solvedAt !== null || r.wrong > 0))
    .sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0))
    .slice(0, 2);
  if (recent[0] && recent[0].wrong >= RULES.suggestHintAfter) return 'down';
  return recent.length === 2 && recent.every((r) => r.solvedUnaided && r.wrong === 0) ? 'up' : 'flat';
}

function independentProblems(s: Skill, mine: ExerciseRecord[], at: Situation): { record: ExerciseRecord; direction: Trend }[] {
  const blocked = (r: ExerciseRecord) => missingFromElsewhere(r.exercise, (c) => shown(at.concepts[c])).length;
  const direction = trend(mine);
  const need = (r: ExerciseRecord) => r.exercise.concepts.filter((c) => s.missing.includes(c)).length;
  return mine
    .filter((r) => r.exercise.role === 'independent' && solvable(r))
    .sort((a, b) => {
      const harder = rank(a.exercise) - rank(b.exercise);
      // Problems needing ideas not yet met elsewhere come later, not never.
      return blocked(a) - blocked(b) || need(b) - need(a) || (direction === 'up' ? -harder : harder);
    })
    .map((record) => ({ record, direction }));
}

function areaSteps(content: Content, events: LearningEvent[], at: Situation, s: Skill): Activity[] {
  const definition = areaOf(s.area);
  const mine = [...at.records.values()].filter((r) => r.exercise.area === s.area);
  const base = { areaId: s.area };
  const out: Activity[] = [];

  if (s.provisionalAt !== null) return out; // only retention checks and optional practice remain
  if (s.state === 'eligible' && s.masteryLeft.length) {
    const id = s.masteryLeft[0];
    out.push(activity({
      ...base, key: `mastery:${id}`, kind: 'mastery', exerciseId: id, title: `Mastery challenge: ${definition.title}`,
      observed: `You solved ${s.counted.length} problems without help, covering ${names(s.covered)}.`,
      reason: 'Solve one unfamiliar problem to reach provisional mastery.',
    }));
  }

  const units = content.units.filter((u) => u.area === s.area);
  const evidenceOf = (u: Unit) => u.concepts.map((c) => at.concepts[c]);
  const gapIn = (u: Unit) => evidenceOf(u).some((e) => e.gap);
  const covered = (u: Unit) => !gapIn(u) && evidenceOf(u).some(shown) && !evidenceOf(u).some((e) => e.status === 'needs_reinforcement');
  const experienced = at.preferences.experience === 'intermediate' || at.preferences.experience === 'revising';
  // Someone who can already solve problems here need not read every lesson first.
  const independentFirst =
    mine.some((r) => r.exercise.role === 'independent' && r.solvedUnaided) ||
    units.some((u) => evidenceOf(u).some((e) => e.families.includes('diagnostic'))) ||
    (experienced && !mine.some((r) => r.wrong > 0) && !units.some(gapIn));

  const lessonSteps = (list: Unit[]) =>
    list.flatMap((u): Activity[] => {
      const status = unitStatus(content, events, u, s, at.records);
      const guided = mine.find((r) => r.exercise.unit === u.id && r.exercise.role === 'guided' && solvable(r));
      const gap = gapIn(u)
        ? { observed: `The diagnostic answer on ${names(u.concepts.filter((c) => at.concepts[c].gap))} was not correct.`, meaning: 'This idea may not be secure yet.' }
        : {};
      const next: Activity[] = [];
      if (status === 'done') return next;
      const read = status === 'practice' || at.skipped.has(u.id);
      if (!read) {
        next.push(
          // Practising a unit's problems is not the same as having begun its lesson.
          status === 'in_progress' && events.some((e) => e.type === 'lesson' && e.unitId === u.id)
            ? activity({ ...base, key: `lesson:${u.id}`, kind: 'continue_lesson', unitId: u.id, title: `Continue: ${u.title}`, reason: 'You started this lesson and have not finished it.' })
            : activity({ ...base, ...gap, key: `lesson:${u.id}`, kind: 'lesson', unitId: u.id, title: `Lesson: ${u.title}`, reason: u.objective }),
        );
      }
      if (guided) {
        next.push(activity({
          ...base, key: `guided:${guided.exercise.id}`, kind: 'guided', unitId: u.id, exerciseId: guided.exercise.id,
          title: `Guided practice: ${guided.exercise.title}`,
          reason: read ? `You ${at.skipped.has(u.id) ? 'skipped the explanation of' : 'read'} "${u.title}". Now apply it with help available.` : `Apply "${u.title}" with help available.`,
        }, guided.exercise));
      }
      return next;
    });

  const progress = `${s.counted.length} of ${RULES.independentSolvesNeeded} unaided solves${s.missing.length ? `; still to show: ${names(s.missing)}` : ''}.`;
  const independent = independentProblems(s, mine, at).map(({ record, direction }, i) => {
    const harder = direction === 'up' && i === 0;
    return activity({
      ...base, key: `independent:${record.exercise.id}`, kind: harder ? 'harder' : 'independent', exerciseId: record.exercise.id,
      title: `${harder ? 'Harder practice' : 'Independent practice'}: ${record.exercise.title}`,
      observed: harder ? 'Your last two problems here were solved without help or wrong answers.' : undefined,
      reason: harder ? `Time for more of a challenge. ${progress}` : `Practise without help. ${progress}`,
    }, record.exercise);
  });

  // Assisted work alone never qualifies, so say why more independent work is wanted.
  if (s.assisted >= 2 && s.counted.length < 2 && independent[0]) {
    independent[0].observed = `${s.assisted} problems here were solved with help and ${s.counted.length} without.`;
    independent[0].meaning = 'Solving without help is the next thing to establish.';
    out.push(independent.shift()!);
  }

  const needed = units.filter((u) => !covered(u));
  const [first, later] = at.close
    ? [needed.filter((u) => essential(u, at.preferences.goal)), needed.filter((u) => !essential(u, at.preferences.goal))]
    : [needed, []];
  if (independentFirst) {
    out.push(...lessonSteps(first.filter(gapIn)), ...independent, ...lessonSteps(first.filter((u) => !gapIn(u))), ...lessonSteps(later));
  } else {
    out.push(...lessonSteps(first), ...independent, ...lessonSteps(later));
  }

  // Solved, but never with the required technique: ask for it again, so nobody is left stuck.
  const fresh = new Set(mine.filter((r) => practice(r) && solvable(r)).flatMap((r) => r.exercise.concepts));
  for (const concept of s.missing.filter((c) => !fresh.has(c))) {
    const r = mine.find((x) => practice(x) && x.solvedUnaided && !x.solutionSeen && x.hintLevel === 0 && x.exercise.concepts.includes(concept));
    if (!r) continue;
    out.push(activity({
      ...base, key: `technique:${r.exercise.id}`, kind: 'revise', exerciseId: r.exercise.id, title: `Solve again using ${CONCEPTS[concept]}: ${r.exercise.title}`,
      observed: `Your correct answers so far did not use ${CONCEPTS[concept]}.`,
      reason: 'Any method solves a problem, but mastery of this topic also needs you to show this one.',
    }, r.exercise));
  }

  const spare = mine.filter((r) => r.exercise.role === 'guided' && solvable(r));
  for (const r of spare) {
    out.push(activity({ ...base, key: `guided:${r.exercise.id}`, kind: 'guided', exerciseId: r.exercise.id, title: `Practice: ${r.exercise.title}`, reason: progress }, r.exercise));
  }

  if (s.exhausted === 'mastery') {
    const old = mine.find((r) => r.exercise.role === 'mastery' && !r.solvedUnaided) ?? mine.find((r) => practice(r) && r.solvedAt !== null);
    if (old) {
      // At the front only once practice is complete; until then ordinary steps lead.
      out[s.state === 'eligible' ? 'unshift' : 'push'](activity({
        ...base, key: `revise:${old.exercise.id}`, kind: 'revise', exerciseId: old.exercise.id, title: `Revisit: ${old.exercise.title}`,
        observed: `Every mastery challenge for ${definition.title} has been used.`,
        reason: 'Your progress is kept. Repeating a problem helps you practise but is not new evidence; more challenges need new content.',
      }, old.exercise));
    }
  }
  return out;
}

function reinforcementStep(content: Content, at: Situation, s: Skill, r: Reinforcement): Activity {
  const source = at.records.get(r.exerciseId)!;
  const unit = content.units.find((u) => u.id === r.unitId)!;
  const mistake = unit.mistakes.find((m) => m.id === r.mistakeId);
  const observed =
    r.problems > 1
      ? `Answers on ${r.problems} different problems went wrong on data that checks ${names(r.concepts)}.`
      : source.exercise.role === 'review' || source.exercise.role === 'mastery'
        ? `The ${source.exercise.role === 'review' ? 'retention check' : 'mastery challenge'} "${source.exercise.title}" was not passed.`
        : `"${source.exercise.title}" took ${source.wrong} or more incorrect answers.`;
  const meaning = r.uncertain
    ? `The results do not show which idea is the problem; it practises ${names(r.concepts)}.`
    : mistake
      ? `This may be the mistake "${mistake.title}".`
      : `${names(r.concepts)} may not be secure yet.`;
  const base = { areaId: s.area, kind: 'reinforce' as const, observed, meaning };
  if (r.stage === 'lesson') {
    return activity({
      ...base, key: `reinforce:${r.key}:lesson`, unitId: r.unitId, stage: 'mistakes', anchor: mistake ? `mistakes:${mistake.id}` : undefined,
      title: mistake ? `Review one mistake: ${mistake.title}` : `Review: ${unit.title}`,
      reason: r.uncertain ? 'Look over the worked examples and common mistakes.' : 'Look at just this part, with its small example, before trying again.',
    });
  }
  const next = at.records.get(r.nextExerciseId!)!.exercise;
  return activity({
    ...base, key: `reinforce:${r.key}:${r.stage}`, exerciseId: next.id,
    title: `${r.stage === 'guided' ? 'Guided' : 'Independent'} practice: ${next.title}`,
    reason: r.stage === 'guided' ? 'Try a different problem with help available.' : 'Now solve a different one on your own, to check the difficulty has gone.',
  }, next);
}

const GOAL_LABEL = { software: 'software engineering', analyst: 'data analyst', engineer: 'data engineering', general: 'general SQL' };

/** Every sensible next activity, best first. */
export function activities(content: Content, events: LearningEvent[], now: number, at = situation(content, events, now)): Activity[] {
  const out: Activity[] = [];
  const learned = events.filter((e) => e.type === 'attempt' || e.type === 'lesson' || e.type === 'hint' || e.type === 'reveal' || e.type === 'start');
  const areaOfEvent = (e: LearningEvent) =>
    e.type === 'lesson' ? content.units.find((u) => u.id === e.unitId)?.area : 'exerciseId' in e ? at.records.get(e.exerciseId)?.exercise.area : undefined;

  // Placement: offered to those who say they know some SQL, and resumed once begun.
  const diagnostic = diagnosticState(content, events, at.preferences.experience);
  const knowsSome = at.preferences.experience !== null && at.preferences.experience !== 'new';
  if (diagnostic.inProgress || (knowsSome && !learned.length && !diagnostic.answered && !diagnostic.skipped)) {
    out.push(activity({
      key: 'diagnostic', kind: 'diagnostic',
      title: diagnostic.inProgress ? 'Continue the diagnostic' : 'Short diagnostic',
      reason: diagnostic.inProgress ? `You have answered ${diagnostic.answered} ${diagnostic.answered === 1 ? 'question' : 'questions'}.` : 'A few questions that adapt to your answers, to find where to start.',
    }));
  }

  const unfinished = at.skills.filter((s) => s.provisionalAt === null);
  const recent = [...learned].sort((a, b) => b.at - a.at).map(areaOfEvent).find(Boolean);
  const target = at.focus ?? unfinished.find((s) => s.area === recent)?.area ?? unfinished[0]?.area;
  const targetSkill = at.skills.find((s) => s.area === target);

  // 1. Reinforcement. A chosen topic is not interrupted by trouble elsewhere.
  const reinforcing = at.skills.flatMap((s) => s.reinforcement.map((r) => ({ s, r })));
  const mine = reinforcing.filter(({ s }) => !at.focus || s.area === at.focus);
  out.push(...mine.map(({ s, r }) => reinforcementStep(content, at, s, r)));

  // 2. A challenge already open.
  for (const r of at.records.values()) {
    const purpose = r.start?.purpose;
    if ((purpose === 'mastery' || purpose === 'review') && !r.assessment && (!at.focus || r.exercise.area === at.focus)) {
      out.push(activity({ key: `${purpose}:${r.exercise.id}`, kind: purpose, areaId: r.exercise.area, exerciseId: r.exercise.id, title: `Finish: ${r.exercise.title}`, reason: 'You opened this challenge and have not finished it.' }, r.exercise));
    }
  }

  // 2b. Mistakes that keep coming back, unless reinforcement already covers the idea.
  const covered = new Set(reinforcing.flatMap(({ r }) => r.concepts));
  const repeated = at.mistakes
    .filter((g) => needsAttention(g) && !covered.has(g.concept!))
    .flatMap((g) => {
      const step = mistakeStep(content, events, at.records, g);
      return step ? [step] : [];
    });
  const here = repeated.filter((a) => !at.focus || a.areaId === at.focus);
  out.push(...here);

  // 3. Gaps the diagnostic found in ideas that lessons of the current area build on.
  if (!at.focus && target) {
    const needed = new Set(content.units.filter((u) => u.area === target).flatMap(unitNeeds));
    for (const unit of content.units.filter((u) => u.area !== target)) {
      const gaps = unit.concepts.filter((c) => needed.has(c) && at.concepts[c].gap);
      if (!gaps.length || unitStatus(content, events, unit, at.skills.find((s) => s.area === unit.area)!, at.records) === 'done') continue;
      out.push(activity({
        key: `lesson:${unit.id}`, kind: 'lesson', areaId: unit.area, unitId: unit.id, title: `Prerequisite: ${unit.title}`,
        observed: `The diagnostic answer on ${names(gaps)} was not correct.`,
        meaning: `${areaOf(target).title} builds on it.`,
        reason: 'Closing this first should make the next topic easier.',
      }));
    }
  }

  // 4. Due retention checks. Once passed over for other study, they move down instead of blocking it.
  const due = at.skills.filter((s) => reviewIsDue(s, now) && s.reviewLeft.length && (!at.focus || s.area === at.focus));
  const reviewOf = (s: Skill) =>
    activity({
      key: `review:${s.reviewLeft[0]}`, kind: 'review', areaId: s.area, exerciseId: s.reviewLeft[0], title: `Retention check: ${areaOf(s.area).title}`,
      observed: s.masteredAt === null ? `You reached provisional mastery on ${when(s.provisionalAt!)}.` : `You last passed a retention check for this area a while ago.`,
      reason: 'A fresh problem checks that it stayed with you.',
    });
  const passedOver = (s: Skill) => learned.some((e) => e.at > s.reviewDueAt! && !('exerciseId' in e && at.records.get(e.exerciseId)?.exercise.role === 'review'));
  out.push(...due.filter((s) => !passedOver(s)).map(reviewOf));

  // 5. The current area: an unfinished lesson first, then its next steps.
  const steps = targetSkill ? areaSteps(content, events, at, targetSkill) : [];
  const resume = steps.find((a) => a.kind === 'continue_lesson');
  if (resume) out.push(resume);
  if (targetSkill && at.focus && !steps.length) {
    // The chosen area is already provisionally mastered: offer unused practice there.
    for (const r of at.records.values()) {
      if (r.exercise.area !== at.focus || !practice(r) || !solvable(r)) continue;
      steps.push(activity({ key: `independent:${r.exercise.id}`, kind: 'independent', areaId: at.focus, exerciseId: r.exercise.id, title: `Practice: ${r.exercise.title}`, reason: 'You chose this topic.' }, r.exercise));
    }
  }
  out.push(...steps);

  // 6. Scheduled skill reviews (never ahead of current learning), then postponed checks and trouble elsewhere.
  const scheduled = at.revisions.flatMap((r) => (r.activity ? [r.activity] : []));
  out.push(...scheduled.filter((a) => !at.focus || a.areaId === at.focus));
  out.push(...repeated.filter((a) => !here.includes(a)));
  out.push(...due.filter(passedOver).map(reviewOf));
  out.push(...reinforcing.filter((x) => !mine.includes(x)).map(({ s, r }) => reinforcementStep(content, at, s, r)));
  out.push(...at.skills.filter((s) => reviewIsDue(s, now) && s.reviewLeft.length && !due.includes(s)).map(reviewOf));

  // 6b. Theory answered wrongly, until the notes are re-read. It adds no coding evidence.
  for (const t of theoryToRevise(events).slice(0, 2)) {
    out.push({
      key: `theory:${t.topic}`, kind: 'theory', title: `Revise theory: ${t.title}`, minutes: 8, href: `/theory/#${t.topic}`,
      reason: `${t.wrong} ${t.wrong === 1 ? 'question' : 'questions'} on this topic ${t.wrong === 1 ? 'was' : 'were'} not right the first time.`,
    });
  }

  // 7. Other unfinished areas, in the recommended order.
  for (const s of unfinished) if (s.area !== target) out.push(...areaSteps(content, events, at, s));

  // 8. Optional work: mixed problems, revision and unsolved mistakes.
  for (const r of at.records.values()) {
    const spread = new Set(r.exercise.concepts.map((c) => CONCEPT_INFO[c].skill)).size;
    if (r.exercise.role === 'independent' && unseen(r) && spread > 1 && r.exercise.concepts.every((c) => shown(at.concepts[c]))) {
      out.push(activity({ key: `independent:${r.exercise.id}`, kind: 'mixed', areaId: r.exercise.area, exerciseId: r.exercise.id, title: `Mixed practice: ${r.exercise.title}`, reason: 'It combines ideas you have shown separately.' }, r.exercise));
    }
  }
  const solved = [...at.records.values()].filter((r) => practice(r) && r.solvedUnaided).sort((a, b) => a.solvedAt! - b.solvedAt!);
  for (const r of solved.slice(0, 3)) {
    out.push(activity({ key: `revise:${r.exercise.id}`, kind: 'revise', areaId: r.exercise.area, exerciseId: r.exercise.id, title: `Revision: ${r.exercise.title}`, reason: `Solved on ${when(r.solvedAt!)}. Solving it again keeps it fresh; it adds no new evidence.` }, r.exercise));
  }
  const troubled = [...at.records.values()].filter((r) => practice(r) && r.wrong > 0 && r.solvedAt === null).sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
  for (const r of troubled.slice(0, 2)) {
    out.push(activity({ key: `mistakes:${r.exercise.id}`, kind: 'mistakes', areaId: r.exercise.area, exerciseId: r.exercise.id, title: `Return to: ${r.exercise.title}`, reason: 'You have not solved this one yet.' }, r.exercise));
  }

  const seen = new Set<string>();
  // The same problem is not listed twice under different reasons.
  const queue = out.filter((a) => {
    const target = a.exerciseId ?? a.key;
    if (at.deferred.has(a.key) || seen.has(a.key) || seen.has(target)) return false;
    seen.add(a.key).add(target);
    return true;
  });
  // The goal and date are part of the explanation when time is short.
  if (at.close && queue[0] && queue[0].kind !== 'diagnostic') {
    const goal = at.preferences.goal ? ` for ${GOAL_LABEL[at.preferences.goal]} preparation` : '';
    queue[0] = { ...queue[0], reason: `${queue[0].reason} Your date is ${at.daysLeft === 0 ? 'today' : at.daysLeft === 1 ? 'tomorrow' : `${at.daysLeft} days away`}, so essential topics come first${goal}.` };
  }
  return queue;
}

export type Recommendation = Activity;

export function recommend(content: Content, events: LearningEvent[], now: number): Activity {
  const at = situation(content, events, now);
  const first = activities(content, events, now, at)[0];
  if (first) return first;
  const waiting = at.skills.filter((s) => s.reviewDueAt !== null && s.reviewDueAt > now).sort((a, b) => a.reviewDueAt! - b.reviewDueAt!)[0];
  const spare = [...at.records.values()].find((r) => r.exercise.role === 'extra' && solvable(r));
  const exhausted = at.skills.filter((s) => s.exhausted).map((s) => areaOf(s.area).title);
  const upcoming = at.revisions.find((r) => r.status === 'upcoming');
  const reason = [
    !waiting && upcoming ? `Your next review is ${when(upcoming.dueAt)}.` : '',
    waiting ? `Your next retention check opens ${when(waiting.reviewDueAt!)}.` : upcoming ? '' : 'There is nothing further this version can assess right now.',
    exhausted.length ? `No fresh challenge is left for ${exhausted.join(', ')}; your progress is kept.` : '',
    at.deferred.size ? 'You postponed some activities until tomorrow.' : '',
  ].filter(Boolean).join(' ');
  return activity({
    key: 'wait', kind: 'wait', exerciseId: spare?.exercise.id,
    title: spare ? `Optional practice: ${spare.exercise.title}` : 'Nothing is due right now', reason,
  }, spare?.exercise);
}

export const hrefFor = (a: Activity): string | null => a.href || null;

/** A different, unsolved practice problem on shared ideas that is easier or harder. */
export function alternative(content: Content, events: LearningEvent[], exerciseId: string, direction: 'easier' | 'harder'): Exercise | undefined {
  const all = records(content, events);
  const from = all.get(exerciseId)!.exercise;
  const sign = direction === 'easier' ? -1 : 1;
  return [...all.values()]
    .filter((r) => practice(r) && solvable(r) && r.exercise.id !== exerciseId && r.exercise.area === from.area && sign * (rank(r.exercise) - rank(from)) > 0)
    .sort((a, b) => {
      const shared = (r: ExerciseRecord) => r.exercise.concepts.filter((c) => from.concepts.includes(c)).length;
      return shared(b) - shared(a) || sign * (rank(a.exercise) - rank(b.exercise));
    })[0]?.exercise;
}
