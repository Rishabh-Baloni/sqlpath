/** Starting, finishing and grading interviews. Kept outside components: they read the clock. */
import { CONTENT } from '../content';
import type { ExecReply, ExecRequest } from '../engine/types';
import { ids, MAX_ANSWER } from '../learning/events';
import { draftKey, MODES, select, sessions, type Config, type Session } from '../learning/interview';
import { gradeInterview } from '../learning/interviewGrading';
import type { ProgressRepository } from '../storage/repository';

export const clock = () => Date.now();
export const when = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const history = (repository: ProgressRepository) => sessions(repository.getSnapshot().events);

/** Takes turns with other tabs, where the browser can. */
function exclusive<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? (locks.request(name, work) as Promise<T>) : work();
}

/** Reads what other tabs saved, unless this one holds answers that never reached disk. */
export async function refresh(repository: ProgressRepository) {
  if (repository.saved) await repository.reload();
}

/** The seed is the start time. Returns the new session's id, or the one already running. */
export function startInterview(repository: ProgressRepository, config: Config): Promise<string> {
  return exclusive('sqlmentor-start', async () => {
    await refresh(repository);
    const running = history(repository).find((s) => !s.end);
    if (running) return running.id;
    const now = Date.now();
    const id = String(now);
    await repository.record({
      id: ids.interview(id), type: 'interview', at: now, sessionId: id, ...config,
      deadline: now + MODES[config.mode].minutes * 60_000,
      questions: select(CONTENT, repository.getSnapshot().events, config, id).questions,
    });
    return id;
  });
}

/** Resolves false if the answer did not reach disk. */
export function saveAnswer(repository: ProgressRepository, session: Session, ref: string, answer: string): Promise<boolean> {
  // Nothing typed after the deadline is part of the interview.
  if (session.end || Date.now() > session.start.deadline) return Promise.resolve(false);
  return repository.saveDraft(draftKey(session.id, ref), answer, Date.now());
}

export function markSeen(repository: ProgressRepository, exerciseId: string) {
  void repository.record({ id: ids.open(exerciseId), type: 'open', at: Date.now(), exerciseId });
}

/** Freezes the saved answers. Calling it again changes nothing. */
export async function finishInterview(repository: ProgressRepository, session: Session): Promise<boolean> {
  const now = Date.now();
  // The answers may have been written in another tab.
  await refresh(repository);
  if (history(repository).find((s) => s.id === session.id)?.end) return false;
  const { drafts } = repository.getSnapshot();
  return repository.record({
    id: ids.interviewEnd(session.id), type: 'interview-end', sessionId: session.id,
    at: Math.max(session.start.at, Math.min(now, session.start.deadline)),
    reason: now >= session.start.deadline ? 'expired' : 'finished',
    answers: session.start.questions.map((q) => ({ ref: q.ref, answer: (drafts[draftKey(session.id, q.ref)]?.sql ?? '').slice(0, MAX_ANSWER) })),
  });
}

const grading = new Set<string>();

/** The engine runs one query at a time; grading waits its turn instead of failing. */
const patient = (execute: (r: ExecRequest) => Promise<ExecReply>) => async (request: ExecRequest) => {
  for (let tries = 0; ; tries++) {
    const reply = await execute(request);
    if (reply.status !== 'error' || reply.kind !== 'busy' || tries >= 300) return reply;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

/** Grades what has not been graded, once, whichever tab asks. */
export async function grade(repository: ProgressRepository, sessionId: string, execute: (r: ExecRequest) => Promise<ExecReply>) {
  if (grading.has(sessionId)) return;
  grading.add(sessionId);
  try {
    await exclusive(`sqlmentor-grade-${sessionId}`, async () => {
      await refresh(repository);
      const session = history(repository).find((s) => s.id === sessionId);
      if (!session?.end) return;
      if (session.result && !session.result.results.some((r) => r.outcome === 'retry')) return;
      for (const event of await gradeInterview(CONTENT, session, patient(execute), Date.now())) await repository.record(event);
    });
  } finally {
    grading.delete(sessionId);
  }
}
