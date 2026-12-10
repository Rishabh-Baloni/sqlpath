/**
 * A user-controlled JSON copy of all learning data. Imported files are untrusted:
 * size is checked first, every record is validated and rebuilt from known fields
 * only, and nothing is changed unless the whole file passes.
 */
import type { Content } from '../learning/evidence';
import { ids, STAGES, type LearningEvent, type LessonStage } from '../learning/events';
import { isDraft, isEvent, isPosition, type Draft, type Position } from './schema';

export const FORMAT = 'sqlmentor-backup';
export const TOO_LARGE = 'The file is larger than 50 MB, which is more than a backup should be.';
export const SCHEMA = 1;
export const APP_VERSION = '0.1.0';
// About 4 MB holds 10,000 records, so this leaves a wide margin.
export const MAX_BYTES = 50 * 1024 * 1024;
const MAX_EVENTS = 100_000;
const MAX_OTHER = 5_000;
/** Allowance for clocks that disagree. */
const SKEW = 2 * 86_400_000;

export interface BackupData {
  events: LearningEvent[];
  drafts: Draft[];
  positions: Position[];
}

export interface Summary {
  events: number;
  submissions: number;
  solved: number;
  lessons: number;
  drafts: number;
  /** Newest activity, or null when there is none. */
  latest: number | null;
}

export type Parsed =
  | { ok: true; data: BackupData; exportedAt: number; summary: Summary; warnings: string[] }
  | { ok: false; error: string };

/** FNV-1a. Detects accidental damage only; it is not protection against editing. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export function summarize(data: BackupData): Summary {
  const attempts = data.events.flatMap((e) => (e.type === 'attempt' ? [e] : []));
  const learning = data.events.filter((e) => e.type !== 'backup');
  return {
    events: data.events.length,
    submissions: attempts.length,
    solved: new Set(attempts.filter((a) => a.verdict === 'accepted').map((a) => a.exerciseId)).size,
    lessons: new Set(data.events.flatMap((e) => (e.type === 'lesson' ? [e.unitId] : []))).size,
    drafts: data.drafts.length,
    latest: learning.length ? learning.reduce((n, e) => Math.max(n, e.at), 0) : null,
  };
}

export function createBackup(data: BackupData, content: Content, now: number): string {
  const body = { events: data.events, drafts: data.drafts, positions: data.positions };
  return JSON.stringify({
    format: FORMAT,
    schema: SCHEMA,
    app: APP_VERSION,
    exportedAt: now,
    content: { exercises: Object.fromEntries(content.exercises.map((e) => [e.id, e.version])) },
    counts: { events: body.events.length, drafts: body.drafts.length, positions: body.positions.length },
    checksum: checksum(JSON.stringify(body)),
    data: body,
  });
}

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
const pick = (from: unknown, keys: string[]): Fields => {
  const source = from as Fields;
  return Object.fromEntries(keys.filter((k) => Object.hasOwn(source, k)).map((k) => [k, source[k]]));
};

const EVENT_FIELDS: Record<LearningEvent['type'], string[]> = {
  attempt: ['exerciseId', 'version', 'sql', 'verdict', 'passed', 'total', 'failedTags', 'failed', 'diff'],
  hint: ['exerciseId', 'level'],
  reveal: ['exerciseId'],
  open: ['exerciseId'],
  start: ['exerciseId', 'purpose'],
  lesson: ['unitId', 'stage'],
  skip: ['unitId'],
  diagnostic: ['itemId', 'correct', 'unsure'],
  'diagnostic-end': ['reason'],
  quiz: ['itemId', 'correct'],
  seen: ['itemId'],
  preferences: ['preferences'],
  defer: ['key', 'until'],
  focus: ['area'],
  plan: ['date', 'signature', 'items'],
  session: ['mode', 'minutes', 'started', 'ended', 'items'],
  archive: ['key', 'archived'],
  backup: [],
  interview: ['sessionId', 'mode', 'difficulty', 'goal', 'deadline', 'questions'],
  'interview-end': ['sessionId', 'reason', 'answers'],
  'interview-result': ['sessionId', 'results'],
};
const PLAN_ITEM = ['key', 'kind', 'title', 'reason', 'href', 'minutes', 'exerciseId', 'unitId'];
const DIFF = ['dataset', 'type', 'expected', 'actual', 'missing', 'extra'];
const NESTED = {
  items: PLAN_ITEM,
  diff: DIFF,
  questions: ['ref', 'kind', 'version', 'fresh'],
  answers: ['ref', 'answer'],
  results: ['ref', 'outcome', 'verdict', 'passed', 'total', 'failed', 'diff'],
};
const SINGLE = new Set(['preferences', 'focus', 'diagnostic-end', 'backup']);
/** References appear in links, so they are limited to the shape content ids have. */
const REFERENCE = /^[a-z0-9-]{1,80}$/;
const DRAFT_KEY = /^[A-Za-z0-9:_-]{1,200}$/;

/** Null when the record is not acceptable. */
function cleanEvent(raw: unknown, latest: number): LearningEvent | null {
  if (!isObject(raw) || typeof raw.type !== 'string' || !Object.hasOwn(EVENT_FIELDS, raw.type)) return null;
  const event = pick(raw, ['id', 'type', 'at', ...EVENT_FIELDS[raw.type as LearningEvent['type']]]);
  if (event.preferences !== undefined) {
    if (!isObject(event.preferences)) return null;
    event.preferences = pick(event.preferences, ['experience', 'goal', 'deadline', 'minutes']);
  }
  for (const [field, keys] of Object.entries(NESTED)) {
    const list = event[field];
    if (list === undefined) continue;
    if (!Array.isArray(list) || !list.every(isObject)) return null;
    event[field] = list.map((x) => pick(x, keys));
  }
  // Interview results carry their own result differences.
  for (const result of (event.results ?? []) as Fields[]) {
    if (result.diff === undefined) continue;
    if (!Array.isArray(result.diff) || !result.diff.every(isObject)) return null;
    result.diff = result.diff.map((x) => pick(x, DIFF));
  }
  if (!isEvent(event) || event.at > latest) return null;

  const { id, type } = event;
  if (SINGLE.has(type) ? id !== type : !id.startsWith(`${type}:`)) return null;
  if (event.type === 'lesson' && id !== ids.lesson(event.unitId, event.stage)) return null;
  if ('sessionId' in event && id !== `${type}:${event.sessionId}`) return null;
  const references = [
    'exerciseId' in event ? event.exerciseId : undefined,
    'unitId' in event ? event.unitId : undefined,
    'itemId' in event ? event.itemId : undefined,
    ...(event.type === 'plan' || event.type === 'session' ? event.items.flatMap((i) => [i.exerciseId, i.unitId]) : []),
    'sessionId' in event ? event.sessionId : undefined,
    ...(event.type === 'interview' ? event.questions.map((q) => q.ref) : []),
  ];
  if (references.some((r) => r !== undefined && !REFERENCE.test(r))) return null;
  // A result cannot pass more data than it was checked on, or be accepted while failing some.
  if (event.type === 'attempt' && (event.passed > event.total || (event.verdict === 'accepted' && event.passed !== event.total))) return null;
  return event;
}

function cleanList<T>(list: unknown, max: number, clean: (v: unknown) => T | null, key: (v: T) => string, what: string): T[] | string {
  if (!Array.isArray(list)) return `The file has no list of ${what}.`;
  if (list.length > max) return `The file has too many ${what}.`;
  const out = new Map<string, T>();
  for (let i = 0; i < list.length; i++) {
    const value = clean(list[i]);
    if (value === null) return `Record ${i + 1} of the ${what} is not valid.`;
    if (out.has(key(value))) return `The file contains the same one of its ${what} twice.`;
    out.set(key(value), value);
  }
  return [...out.values()];
}

export function parseBackup(text: string, content: Content, now: number): Parsed {
  const refuse = (error: string): Parsed => ({ ok: false, error });
  if (text.length > MAX_BYTES) return refuse(TOO_LARGE);
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return refuse('The file is not valid JSON. It may be incomplete or damaged.');
  }
  if (!isObject(file) || file.format !== FORMAT) return refuse('This is not a SQLMentor backup file.');
  if (file.schema !== SCHEMA) return refuse('This backup was made by a different version of the format, which this version cannot read.');
  const { exportedAt, data } = file;
  if (typeof exportedAt !== 'number' || !Number.isFinite(exportedAt) || exportedAt < 0) return refuse('The export time is missing or invalid.');
  if (exportedAt > now + SKEW) return refuse('The export time is in the future. Check this device’s clock.');
  if (!isObject(data)) return refuse('The file contains no data.');
  if (file.checksum !== checksum(JSON.stringify(data))) return refuse('The contents do not match the file’s checksum, so it was damaged or edited.');

  const latest = exportedAt + SKEW;
  const events = cleanList(data.events, MAX_EVENTS, (v) => cleanEvent(v, latest), (e) => e.id, 'history records');
  if (typeof events === 'string') return refuse(events);
  const drafts = cleanList<Draft>(
    data.drafts, MAX_OTHER,
    (v) => (isObject(v) && isDraft(v) && DRAFT_KEY.test(v.exerciseId) && v.updatedAt <= latest ? (pick(v, ['exerciseId', 'sql', 'updatedAt']) as unknown as Draft) : null),
    (d) => d.exerciseId, 'drafts',
  );
  if (typeof drafts === 'string') return refuse(drafts);
  const positions = cleanList<Position>(
    data.positions, MAX_OTHER,
    (v) =>
      isObject(v) && isPosition(v) && REFERENCE.test(v.unitId) && STAGES.includes(v.stage as LessonStage) && v.updatedAt <= latest
        ? (pick(v, ['unitId', 'stage', 'step', 'updatedAt']) as unknown as Position)
        : null,
    (p) => p.unitId, 'lesson positions',
  );
  if (typeof positions === 'string') return refuse(positions);

  const counts = file.counts;
  if (!isObject(counts) || counts.events !== events.length || counts.drafts !== drafts.length || counts.positions !== positions.length) {
    return refuse('The record counts do not match the contents, so the file is incomplete.');
  }

  const versions = new Map(content.exercises.map((e) => [e.id, e.version]));
  const attempts = events.flatMap((e) => (e.type === 'attempt' ? [e] : []));
  const unknown = attempts.filter((a) => !versions.has(a.exerciseId)).length;
  const changed = attempts.filter((a) => versions.has(a.exerciseId) && versions.get(a.exerciseId) !== a.version).length;
  const warnings = [
    unknown ? `${unknown} submission(s) belong to problems this version does not have. They are kept but not used.` : '',
    changed ? `${changed} submission(s) answer an earlier or later form of a problem. They are kept as history, not as evidence.` : '',
  ].filter(Boolean);

  const clean = { events, drafts, positions };
  return { ok: true, data: clean, exportedAt, summary: summarize(clean), warnings };
}
