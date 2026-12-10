/** Append-only learning history. Everything about progress is derived from these. */
import type { AreaId } from '../content/curriculum';

export type Verdict = 'accepted' | 'wrong_answer' | 'syntax_error' | 'execution_error' | 'time_limit' | 'result_limit';

export type LessonStage = 'idea' | 'demo' | 'try' | 'mistakes' | 'practice';
export const STAGES: LessonStage[] = ['idea', 'demo', 'try', 'mistakes', 'practice'];

export type Experience = 'new' | 'basic' | 'intermediate' | 'revising';
export type Goal = 'software' | 'analyst' | 'engineer' | 'general';

export interface Preferences {
  experience: Experience | null;
  goal: Goal | null;
  /** Local calendar date, YYYY-MM-DD. */
  deadline: string | null;
  minutes: number;
}

/** How one dataset's result differed, kept small enough to show in the notebook. */
export interface ResultDiff {
  dataset: string;
  type: 'rows' | 'order' | 'column_count' | 'column_names';
  expected: number;
  actual: number;
  /** A few example rows, written out. */
  missing: string[];
  extra: string[];
}

export const MAX_DIFFS = 5;
export const MAX_DIFF_ROWS = 2;
export const MAX_DIFF_TEXT = 160;
export const MAX_SESSION_ITEMS = 20;

/** One entry of a saved daily plan or revision session. */
export interface PlanItem {
  key: string;
  kind: string;
  title: string;
  reason: string;
  href: string;
  minutes: number;
  /** What completes it. */
  exerciseId?: string;
  unitId?: string;
}

export type InterviewMode = 'quick' | 'standard' | 'full';
export type InterviewDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';

export interface InterviewQuestion {
  /** An exercise id, or a reasoning question id. */
  ref: string;
  kind: 'code' | 'quiz';
  version: number;
  /** Not seen by the student when the interview was created. */
  fresh: boolean;
}

/** SQL, or the chosen option's number as text. */
export interface InterviewAnswer {
  ref: string;
  answer: string;
}

export type InterviewOutcome = 'correct' | 'incorrect' | 'unanswered' | 'retry' | 'unavailable';

export interface InterviewResult {
  ref: string;
  outcome: InterviewOutcome;
  verdict?: Verdict;
  passed?: number;
  total?: number;
  failed?: string[];
  diff?: ResultDiff[];
}

export const MAX_INTERVIEW_QUESTIONS = 12;
export const MAX_ANSWER = 20_000;

type Base = { id: string; at: number };

export type LearningEvent = Base &
  (
    | {
        type: 'attempt';
        exerciseId: string;
        version: number;
        sql: string;
        verdict: Verdict;
        passed: number;
        total: number;
        failedTags: string[];
        /** Ids of the datasets that failed. Absent in history recorded by older versions. */
        failed?: string[];
        /** Result differences for wrong answers. Absent in older history. */
        diff?: ResultDiff[];
      }
    | { type: 'hint'; exerciseId: string; level: 1 | 2 | 3 }
    | { type: 'reveal'; exerciseId: string }
    /** A reserved challenge was opened; `purpose` records whether it could count at that moment. */
    | { type: 'start'; exerciseId: string; purpose: 'mastery' | 'review' | 'none' }
    /** First time an exercise was shown. */
    | { type: 'open'; exerciseId: string }
    /** Latest visit to a lesson stage. */
    | { type: 'lesson'; unitId: string; stage: LessonStage }
    /** The student chose to skip a lesson's explanation. */
    | { type: 'skip'; unitId: string }
    | { type: 'diagnostic'; itemId: string; correct: boolean; unsure: boolean }
    | { type: 'diagnostic-end'; reason: 'skipped' | 'stopped' }
    /** A theory or reasoning question was shown, so it is no longer unfamiliar. */
    | { type: 'seen'; itemId: string }
    /** The first answer to a theory question. Later tries are practice and are not stored. */
    | { type: 'quiz'; itemId: string; correct: boolean }
    | { type: 'preferences'; preferences: Preferences }
    /** "Not today": hides an activity until the given time. */
    | { type: 'defer'; key: string; until: number }
    /** A topic the student chose to work on, or null to follow the recommended path. */
    | { type: 'focus'; area: AreaId | null }
    | { type: 'plan'; date: string; signature: string; items: PlanItem[] }
    /** A revision session chosen by time available. `at` is when it started. */
    | { type: 'session'; mode: 'revision' | 'interview'; minutes: number; started: number; ended: boolean; items: PlanItem[] }
    /** Hides a notebook entry. The evidence itself is untouched. */
    | { type: 'archive'; key: string; archived: boolean }
    /** A mock interview that was started. `at` is the start; the deadline is fixed then. */
    | {
        type: 'interview';
        sessionId: string;
        mode: InterviewMode;
        difficulty: InterviewDifficulty;
        goal: Goal;
        deadline: number;
        questions: InterviewQuestion[];
      }
    /** The answers as they stood when it finished. Recorded once. */
    | { type: 'interview-end'; sessionId: string; reason: 'finished' | 'expired'; answers: InterviewAnswer[] }
    /** Grading outcomes; replaced only while some answers still await grading. */
    | { type: 'interview-result'; sessionId: string; results: InterviewResult[] }
    /** When progress was last exported. */
    | { type: 'backup' }
  );

/** These keep only their latest value. */
export const REPLACEABLE = new Set<LearningEvent['type']>(['lesson', 'preferences', 'defer', 'focus', 'plan', 'diagnostic-end', 'session', 'archive', 'backup', 'interview-result']);

export const MAX_STORED_SQL = 4000;
export const MAX_PLAN_ITEMS = 40;

/** FNV-1a; only used to recognise a repeated submission. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(36)}-${text.length}`;
}

// Deterministic ids make recording idempotent, including across tabs.
export const ids = {
  // The verdict is included so that a query which once timed out can still be recorded when it passes.
  // `again` distinguishes a later day's revision of a solved problem, which adds no evidence.
  attempt: (exerciseId: string, version: number, sql: string, verdict: Verdict, again = '') =>
    `attempt:${exerciseId}:${version}:${verdict}:${hash(sql.trim())}${again && `:${again}`}`,
  // `again` records looking once more during a later revision.
  hint: (exerciseId: string, level: number, again = '') => `hint:${exerciseId}:${level}${again && `:${again}`}`,
  reveal: (exerciseId: string, again = '') => `reveal:${exerciseId}${again && `:${again}`}`,
  start: (exerciseId: string) => `start:${exerciseId}`,
  open: (exerciseId: string) => `open:${exerciseId}`,
  lesson: (unitId: string, stage: LessonStage) => `lesson:${unitId}:${stage}`,
  skip: (unitId: string) => `skip:${unitId}`,
  diagnostic: (itemId: string) => `diagnostic:${itemId}`,
  diagnosticEnd: 'diagnostic-end',
  quiz: (itemId: string) => `quiz:${itemId}`,
  seen: (itemId: string) => `seen:${itemId}`,
  preferences: 'preferences',
  defer: (key: string) => `defer:${key}`,
  focus: 'focus',
  plan: (date: string) => `plan:${date}`,
  session: (started: number) => `session:${started}`,
  archive: (key: string) => `archive:${key}`,
  backup: 'backup',
  interview: (sessionId: string) => `interview:${sessionId}`,
  interviewEnd: (sessionId: string) => `interview-end:${sessionId}`,
  interviewResult: (sessionId: string) => `interview-result:${sessionId}`,
};
