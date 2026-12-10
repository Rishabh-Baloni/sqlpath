/**
 * Mock interviews: choosing questions, reading sessions from history, scoring and feedback.
 * Pure functions; the clock and the random seed are passed in.
 */
import { area, type AreaId } from '../content/curriculum';
import { INTERVIEW_QUIZ } from '../content/interviewQuiz';
import { QUIZ, THEORY_TOPICS, type Quiz } from '../content/theory';
import type { Exercise } from '../content/types';
import { records, unseen, type Content, type ExerciseRecord } from './evidence';
import type { Goal, InterviewDifficulty, InterviewMode, InterviewQuestion, LearningEvent } from './events';
import { mistakes } from './mistakes';
import { pickProblem } from './revision';
import { classify } from './taxonomy';

export const MODES: Record<InterviewMode, { title: string; minutes: number; code: number; reasoning: number; mix: Exercise['difficulty'][] }> = {
  quick: { title: 'Quick', minutes: 15, code: 2, reasoning: 1, mix: ['easy', 'medium'] },
  standard: { title: 'Standard', minutes: 30, code: 3, reasoning: 2, mix: ['easy', 'medium', 'hard'] },
  full: { title: 'Full', minutes: 60, code: 6, reasoning: 2, mix: ['easy', 'easy', 'medium', 'medium', 'hard', 'hard'] },
};
export const DIFFICULTY: Record<InterviewDifficulty, string> = { easy: 'Beginner', medium: 'Intermediate', hard: 'Advanced', mixed: 'Mixed' };
export const GOALS: Record<Goal, string> = { software: 'Software engineering', analyst: 'Data analyst', engineer: 'Data engineering', general: 'General SQL' };
export const POINTS = { code: 10, quiz: 5 };

/** What each goal leans towards. A preference only, not a model of any employer. */
const FOCUS: Record<Goal, { areas: AreaId[]; topics: string[] }> = {
  software: { areas: ['joins', 'aggregation', 'subqueries', 'patterns'], topics: ['keys', 'indexes', 'transactions'] },
  analyst: { areas: ['aggregation', 'windows', 'expressions', 'joins'], topics: ['reasoning', 'normalisation'] },
  engineer: { areas: ['joins', 'ctes', 'windows', 'relations'], topics: ['optimisation', 'design', 'isolation'] },
  general: { areas: [], topics: [] },
};

export interface Config {
  mode: InterviewMode;
  difficulty: InterviewDifficulty;
  goal: Goal;
}

type Of<T extends LearningEvent['type']> = Extract<LearningEvent, { type: T }>;

export interface Session {
  id: string;
  start: Of<'interview'>;
  end: Of<'interview-end'> | null;
  result: Of<'interview-result'> | null;
}

/** Newest first. */
export function sessions(events: LearningEvent[]): Session[] {
  const find = (id: string) => events.find((e) => e.id === id);
  return events
    .flatMap((e): Session[] =>
      e.type === 'interview'
        ? [{
            id: e.sessionId, start: e,
            end: (find(`interview-end:${e.sessionId}`) as Of<'interview-end'> | undefined) ?? null,
            result: (find(`interview-result:${e.sessionId}`) as Of<'interview-result'> | undefined) ?? null,
          }]
        : [],
    )
    .sort((a, b) => b.start.at - a.start.at);
}

export const draftKey = (sessionId: string, ref: string) => `interview:${sessionId}:${ref}`;

export const quizById = (id: string): Quiz | undefined => [...INTERVIEW_QUIZ, ...QUIZ].find((q) => q.id === id);

function random(seed: string, id: string): number {
  let h = 0x811c9dc5;
  for (const c of `${seed}:${id}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

interface Candidate {
  ref: string;
  version: number;
  fresh: boolean;
  /** When an interview last asked it; 0 if never. */
  lastAsked: number;
  /** Smaller is better, after freshness. */
  preference: number;
  group: string;
  family: string;
}

/** Takes the best remaining one each time, spreading over groups and never two of one family. */
function take(pool: Candidate[], count: number, used: { families: Set<string>; groups: Map<string, number> }): Candidate[] {
  const out: Candidate[] = [];
  while (out.length < count) {
    const crowd = (c: Candidate) => used.groups.get(c.group) ?? 0;
    const next = pool
      .filter((c) => !used.families.has(c.family) && !out.includes(c))
      .sort((a, b) => Number(b.fresh) - Number(a.fresh) || crowd(a) - crowd(b) || a.lastAsked - b.lastAsked || a.preference - b.preference)[0];
    if (!next) break;
    out.push(next);
    used.families.add(next.family);
    used.groups.set(next.group, crowd(next) + 1);
  }
  return out;
}

export interface Selection {
  questions: InterviewQuestion[];
  /** How many have been seen before. */
  repeated: number;
}

/**
 * The same history, configuration and seed always give the same questions.
 * Only interview questions and independent practice are eligible: mastery,
 * retention and diagnostic questions are never used.
 */
export function select(content: Content, events: LearningEvent[], config: Config, seed: string): Selection {
  const mode = MODES[config.mode];
  const focus = FOCUS[config.goal];
  const history = records(content, events);
  const asked = new Map<string, number>();
  for (const s of sessions(events).reverse()) for (const q of s.start.questions) asked.set(q.ref, s.start.at);
  const weak = new Set(
    [...history.values()].filter((r) => r.wrong > 0 && !r.solvedUnaided).map((r) => r.exercise.area),
  );

  const coding: (Candidate & { level: Exercise['difficulty'] })[] = content.exercises
    .filter((e) => e.role === 'interview' || e.role === 'independent')
    .map((e) => {
      const r = history.get(e.id)!;
      return {
        ref: e.id, version: e.version, level: e.difficulty, group: e.area!, family: e.family ?? e.id,
        fresh: unseen(r) && !asked.has(e.id),
        lastAsked: asked.get(e.id) ?? 0,
        preference: random(seed, e.id) + (e.role === 'interview' ? 0 : 1) - (focus.areas.includes(e.area!) ? 0.4 : 0) - (weak.has(e.area) ? 0.2 : 0),
      };
    });

  const used = { families: new Set<string>(), groups: new Map<string, number>() };
  const levels = config.difficulty === 'mixed' ? mode.mix : Array<Exercise['difficulty']>(mode.code).fill(config.difficulty);
  const code = levels.flatMap((level) => take(coding.filter((c) => c.level === level), 1, used));

  const answered = new Map(events.flatMap((e) => (e.type === 'quiz' ? [[e.itemId, e.correct] as const] : [])));
  const viewed = new Set(events.flatMap((e) => (e.type === 'seen' ? [e.itemId] : [])));
  const reasoning: (Candidate & { format: Quiz['format'] })[] = [...INTERVIEW_QUIZ, ...QUIZ].map((q) => ({
    ref: q.id, version: 1, format: q.format, group: `topic:${q.topic}`, family: q.id,
    fresh: !answered.has(q.id) && !asked.has(q.id) && !viewed.has(q.id),
    lastAsked: asked.get(q.id) ?? 0,
    preference:
      random(seed, q.id) + (INTERVIEW_QUIZ.includes(q) ? 0 : 1) - (focus.topics.includes(q.topic) ? 0.4 : 0) - (answered.get(q.id) === false ? 0.2 : 0),
  }));
  // Reading or fixing a query and explaining theory, in turn.
  const quiz: Candidate[] = [];
  const first = random(seed, 'format') < 0.5 ? 0 : 1;
  for (let i = 0; i < mode.reasoning; i++) {
    const wantQuery = (i + first) % 2 === 0;
    quiz.push(...take(reasoning.filter((c) => (c.format !== 'choice') === wantQuery), 1, used));
  }

  const level = (c: Candidate) => ['easy', 'medium', 'hard'].indexOf(history.get(c.ref)!.exercise.difficulty);
  const questions: InterviewQuestion[] = [
    ...[...code].sort((a, b) => level(a) - level(b)).map((c) => ({ ref: c.ref, kind: 'code' as const, version: c.version, fresh: c.fresh })),
    ...quiz.map((c) => ({ ref: c.ref, kind: 'quiz' as const, version: c.version, fresh: c.fresh })),
  ];
  return { questions, repeated: questions.filter((q) => !q.fresh).length };
}

export function topicOf(content: Content, question: InterviewQuestion): string {
  if (question.kind === 'code') {
    const exercise = content.exercises.find((e) => e.id === question.ref);
    return exercise?.area ? area(exercise.area).title : 'Removed question';
  }
  const quiz = quizById(question.ref);
  if (!quiz) return 'Removed question';
  if (quiz.format === 'predict') return 'Predicting output';
  if (quiz.format === 'debug') return 'Query debugging';
  return `Theory: ${THEORY_TOPICS.find((t) => t.id === quiz.topic)!.title}`;
}

export interface Score {
  points: number;
  max: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** Not yet graded; their points are not in `max`. */
  pending: number;
  usedMs: number;
  topics: { topic: string; points: number; max: number; unanswered: number }[];
}

export function score(content: Content, session: Session): Score | null {
  if (!session.end || !session.result) return null;
  const out: Score = {
    points: 0, max: 0, correct: 0, incorrect: 0, unanswered: 0, pending: 0,
    usedMs: session.end.at - session.start.at, topics: [],
  };
  for (const q of session.start.questions) {
    const outcome = session.result.results.find((r) => r.ref === q.ref)?.outcome ?? 'retry';
    if (outcome === 'retry' || outcome === 'unavailable') {
      out.pending++;
      continue;
    }
    const worth = POINTS[q.kind];
    const got = outcome === 'correct' ? worth : 0;
    out[outcome]++;
    out.points += got;
    out.max += worth;
    const name = topicOf(content, q);
    let topic = out.topics.find((t) => t.topic === name);
    if (!topic) out.topics.push((topic = { topic: name, points: 0, max: 0, unanswered: 0 }));
    topic.points += got;
    topic.max += worth;
    if (outcome === 'unanswered') topic.unanswered++;
  }
  return out;
}

export interface Feedback {
  strengths: string[];
  /** Topics with at least one incorrect answer. Unanswered questions say nothing about knowledge. */
  practise: string[];
  recurring: string[];
  links: { title: string; href: string }[];
}

export function feedback(content: Content, events: LearningEvent[], session: Session, now: number): Feedback {
  const answered = (session.result?.results ?? []).filter((r) => r.outcome === 'correct' || r.outcome === 'incorrect');
  const wrong = answered.filter((r) => r.outcome === 'incorrect');
  const topic = (ref: string) => topicOf(content, session.start.questions.find((q) => q.ref === ref)!);
  const practise = [...new Set(wrong.map((r) => topic(r.ref)))];
  const strengths = [...new Set(answered.map((r) => topic(r.ref)))].filter((t) => !practise.includes(t));
  const refs = new Set(wrong.map((r) => r.ref));
  const recurring = mistakes(content, events)
    .filter((g) => g.certainty !== 'uncertain' && (g.exercises.length > 1 || g.recurrences > 0) && g.exercises.some((e) => refs.has(e)))
    .map((g) => g.title);

  const links = new Map<string, string>();
  const history = records(content, events);
  const independent = new Map<string, ExerciseRecord>([...history].filter(([, r]) => r.exercise.role === 'independent'));
  const chosen = new Set(session.start.questions.map((q) => q.ref));
  for (const result of wrong) {
    const exercise = content.exercises.find((e) => e.id === result.ref);
    if (!exercise) {
      const quiz = quizById(result.ref);
      if (quiz) links.set(`/theory/#${quiz.topic}`, `Revise theory: ${THEORY_TOPICS.find((t) => t.id === quiz.topic)!.title}`);
      continue;
    }
    const sql = session.end!.answers.find((a) => a.ref === result.ref)?.answer ?? '';
    const found = classify(exercise, content.units, { sql, failed: result.failed, diff: result.diff });
    const unit = content.units.find((u) => u.id === ((found.certainty !== 'uncertain' && found.unitId) || exercise.unit));
    if (unit) links.set(`/learn/${unit.id}/`, `Lesson: ${unit.title}`);
    const next = pickProblem(independent, exercise.concepts.filter((c) => c !== 'select'), now, { exclude: chosen });
    if (next) links.set(`/exercise/${next.exercise.id}/`, `Practise: ${next.exercise.title}`);
  }
  if (wrong.some((r) => content.exercises.some((e) => e.id === r.ref))) links.set('/revision/', 'Revision schedule');
  return { strengths, practise, recurring, links: [...links].map(([href, title]) => ({ href, title })) };
}

/** Theory topics with a wrong first answer that has not been re-read since. */
export function theoryToRevise(events: LearningEvent[]): { topic: string; title: string; wrong: number }[] {
  const since = new Map(events.flatMap((e) => (e.type === 'archive' && e.archived && e.key.startsWith('theory:') ? [[e.key.slice(7), e.at] as const] : [])));
  return THEORY_TOPICS.flatMap((t) => {
    const wrong = events.filter(
      (e) => e.type === 'quiz' && !e.correct && quizById(e.itemId)?.topic === t.id && e.at > (since.get(t.id) ?? -1),
    ).length;
    return wrong ? [{ topic: t.id, title: t.title, wrong }] : [];
  }).sort((a, b) => b.wrong - a.wrong);
}

/**
 * Interviews are set side by side only when length, difficulty, number of SQL
 * problems and maximum points all match and everything was graded. Oldest first.
 */
export function comparable(content: Content, all: Session[]) {
  const groups = new Map<string, { label: string; scores: { at: number; points: number; max: number; repeated: number }[] }>();
  for (const s of [...all].reverse()) {
    const result = score(content, s);
    if (!result || result.pending || !result.max) continue;
    const coding = s.start.questions.filter((q) => q.kind === 'code').length;
    const key = `${s.start.mode}:${s.start.difficulty}:${coding}:${result.max}`;
    const group = groups.get(key) ?? { label: `${MODES[s.start.mode].title}, ${DIFFICULTY[s.start.difficulty]}, out of ${result.max} points`, scores: [] };
    group.scores.push({ at: s.start.at, points: result.points, max: result.max, repeated: s.start.questions.filter((q) => !q.fresh).length });
    groups.set(key, group);
  }
  return [...groups.values()].filter((g) => g.scores.length >= 2);
}
