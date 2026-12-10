import { AREA_IDS } from '../content/curriculum';
import {
  MAX_ANSWER, MAX_DIFF_ROWS, MAX_DIFF_TEXT, MAX_DIFFS, MAX_INTERVIEW_QUESTIONS, MAX_PLAN_ITEMS, MAX_SESSION_ITEMS, MAX_STORED_SQL, STAGES, type LearningEvent,
} from '../learning/events';

export interface Draft {
  exerciseId: string;
  sql: string;
  updatedAt: number;
}

export interface Position {
  unitId: string;
  stage: string;
  step: number;
  updatedAt: number;
}

export const MAX_DRAFT = 20_000;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max;
const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const count = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
const VERDICTS = ['accepted', 'wrong_answer', 'syntax_error', 'execution_error', 'time_limit', 'result_limit'];

const texts = (v: unknown) => Array.isArray(v) && v.length <= 50 && v.every((t) => text(t));
const optional = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v);
const oneOf = (v: unknown, values: (string | null)[]) => values.includes(v as string);

const isPreferences = (v: unknown) =>
  isObject(v) &&
  oneOf(v.experience, ['new', 'basic', 'intermediate', 'revising', null]) &&
  oneOf(v.goal, ['software', 'analyst', 'engineer', 'general', null]) &&
  (v.deadline === null || (text(v.deadline, 10) && /^\d{4}-\d{2}-\d{2}$/.test(v.deadline))) &&
  count(v.minutes) && (v.minutes as number) >= 5 && (v.minutes as number) <= 480;

// Saved links are rendered, so only the application's own pages are allowed.
const INTERNAL = /^(|\/(diagnostic|revision|notebook|patterns|interview)\/|\/theory\/(#[a-z]{1,30})?|\/(exercise|learn)\/[a-z0-9-]{1,80}\/(#[a-z0-9:-]{1,80})?)$/;

const isPlanItem = (v: unknown) =>
  isObject(v) && text(v.key) && text(v.kind, 30) && text(v.title, 300) && text(v.reason, 600) &&
  text(v.href) && INTERNAL.test(v.href) && count(v.minutes) && optional(v.exerciseId, (x) => text(x)) && optional(v.unitId, (x) => text(x));

const rows = (v: unknown) => Array.isArray(v) && v.length <= MAX_DIFF_ROWS && v.every((t) => text(t, MAX_DIFF_TEXT));
const isDiff = (v: unknown) =>
  isObject(v) && text(v.dataset) && oneOf(v.type, ['rows', 'order', 'column_count', 'column_names']) &&
  count(v.expected) && count(v.actual) && rows(v.missing) && rows(v.extra);

const questions = (v: unknown, check: (x: Record<string, unknown>) => boolean) =>
  Array.isArray(v) && v.length <= MAX_INTERVIEW_QUESTIONS && v.every((x) => isObject(x) && text(x.ref, 80) && check(x));

const isResult = (x: Record<string, unknown>) =>
  oneOf(x.outcome, ['correct', 'incorrect', 'unanswered', 'retry', 'unavailable']) &&
  optional(x.verdict, (v) => VERDICTS.includes(v as string)) && optional(x.passed, count) && optional(x.total, count) &&
  optional(x.failed, texts) && optional(x.diff, (d) => Array.isArray(d) && d.length <= MAX_DIFFS && d.every(isDiff));

export function isEvent(v: unknown): v is LearningEvent {
  if (!isObject(v) || !text(v.id) || !time(v.at)) return false;
  switch (v.type) {
    case 'attempt':
      return (
        text(v.exerciseId) && count(v.version) && text(v.sql, MAX_STORED_SQL) && VERDICTS.includes(v.verdict as string) &&
        count(v.passed) && count(v.total) && texts(v.failedTags) && optional(v.failed, texts) &&
        optional(v.diff, (d) => Array.isArray(d) && d.length <= MAX_DIFFS && d.every(isDiff))
      );
    case 'hint':
      return text(v.exerciseId) && [1, 2, 3].includes(v.level as number);
    case 'reveal':
    case 'open':
      return text(v.exerciseId);
    case 'start':
      return text(v.exerciseId) && oneOf(v.purpose, ['mastery', 'review', 'none']);
    case 'lesson':
      return text(v.unitId) && (STAGES as string[]).includes(v.stage as string);
    case 'skip':
      return text(v.unitId);
    case 'diagnostic':
      return text(v.itemId) && typeof v.correct === 'boolean' && typeof v.unsure === 'boolean';
    case 'seen':
      return text(v.itemId);
    case 'quiz':
      return text(v.itemId) && typeof v.correct === 'boolean';
    case 'diagnostic-end':
      return oneOf(v.reason, ['skipped', 'stopped']);
    case 'preferences':
      return isPreferences(v.preferences);
    case 'defer':
      return text(v.key) && time(v.until);
    case 'focus':
      return oneOf(v.area, [...AREA_IDS, null]);
    case 'plan':
      return (
        text(v.date, 10) && text(v.signature, 2000) && Array.isArray(v.items) && v.items.length <= MAX_PLAN_ITEMS &&
        v.items.every(isPlanItem)
      );
    case 'session':
      return (
        oneOf(v.mode, ['revision', 'interview']) && count(v.minutes) && time(v.started) && typeof v.ended === 'boolean' &&
        Array.isArray(v.items) && v.items.length <= MAX_SESSION_ITEMS && v.items.every(isPlanItem)
      );
    case 'archive':
      return text(v.key) && typeof v.archived === 'boolean';
    case 'interview':
      return (
        text(v.sessionId, 40) && oneOf(v.mode, ['quick', 'standard', 'full']) && oneOf(v.difficulty, ['easy', 'medium', 'hard', 'mixed']) &&
        oneOf(v.goal, ['software', 'analyst', 'engineer', 'general']) && time(v.deadline) &&
        questions(v.questions, (q) => oneOf(q.kind, ['code', 'quiz']) && count(q.version) && typeof q.fresh === 'boolean')
      );
    case 'interview-end':
      return text(v.sessionId, 40) && oneOf(v.reason, ['finished', 'expired']) && questions(v.answers, (a) => text(a.answer, MAX_ANSWER));
    case 'interview-result':
      return text(v.sessionId, 40) && questions(v.results, isResult);
    case 'backup':
      return true;
    default:
      return false;
  }
}

export const isDraft = (v: unknown): v is Draft =>
  isObject(v) && text(v.exerciseId) && text(v.sql, MAX_DRAFT) && time(v.updatedAt);

export const isPosition = (v: unknown): v is Position =>
  isObject(v) && text(v.unitId) && text(v.stage) && count(v.step) && time(v.updatedAt);
