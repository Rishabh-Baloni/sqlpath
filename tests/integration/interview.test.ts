import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { finishInterview, grade, saveAnswer, startInterview } from '../../src/components/interviewActions';
import { records, skills } from '../../src/learning/evidence';
import { ids, type LearningEvent } from '../../src/learning/events';
import { comparable, feedback, MODES, quizById, score, select, sessions, theoryToRevise, type Config } from '../../src/learning/interview';
import { mistakes } from '../../src/learning/mistakes';
import { dailyPlan, planEvent } from '../../src/learning/plan';
import { activities } from '../../src/learning/recommend';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { isEvent } from '../../src/storage/schema';
import { ProgressRepository } from '../../src/storage/repository';
import { directExecutor } from '../helpers';

const exercise = (id: string) => CONTENT.exercises.find((e) => e.id === id)!;
const all: Config[] = (['quick', 'standard', 'full'] as const).flatMap((mode) =>
  (['easy', 'medium', 'hard', 'mixed'] as const).flatMap((difficulty) =>
    (['software', 'analyst', 'engineer', 'general'] as const).map((goal) => ({ mode, difficulty, goal })),
  ),
);

async function open(factory = new IDBFactory()) {
  const repository = new ProgressRepository(factory);
  await repository.open();
  return repository;
}
const history = (r: ProgressRepository) => sessions(r.getSnapshot().events);

describe('selection', () => {
  it('fills every configuration without reserved or repeated questions', () => {
    for (const config of all) {
      const { questions, repeated } = select(CONTENT, [], config, 'seed');
      const mode = MODES[config.mode];
      expect(questions, JSON.stringify(config)).toHaveLength(mode.code + mode.reasoning);
      expect(repeated).toBe(0);
      expect(new Set(questions.map((q) => q.ref)).size).toBe(questions.length);
      const coding = questions.filter((q) => q.kind === 'code').map((q) => exercise(q.ref));
      for (const e of coding) {
        expect(['interview', 'independent']).toContain(e.role);
        if (config.difficulty !== 'mixed') expect(e.difficulty).toBe(config.difficulty);
      }
      expect(new Set(coding.map((e) => e.family ?? e.id)).size).toBe(coding.length);
      expect(new Set(coding.map((e) => e.area)).size).toBeGreaterThanOrEqual(Math.min(coding.length, 3));
      for (const q of questions.filter((x) => x.kind === 'quiz')) expect(quizById(q.ref)).toBeDefined();
    }
  });

  it('is decided by the history, settings and seed', () => {
    const config: Config = { mode: 'full', difficulty: 'mixed', goal: 'general' };
    expect(select(CONTENT, [], config, 'a')).toEqual(select(CONTENT, [], config, 'a'));
    expect(select(CONTENT, [], config, 'a')).not.toEqual(select(CONTENT, [], config, 'b'));
  });

  it('prefers questions never seen, and says when it cannot', () => {
    const config: Config = { mode: 'full', difficulty: 'hard', goal: 'general' };
    const first = select(CONTENT, [], config, 'a');
    const seen: LearningEvent[] = first.questions
      .filter((q) => q.kind === 'code')
      .map((q) => ({ id: ids.open(q.ref), type: 'open', at: 1, exerciseId: q.ref }));
    const second = select(CONTENT, seen, config, 'a');
    expect(second.questions.filter((q) => q.kind === 'code' && seen.some((e) => 'exerciseId' in e && e.exerciseId === q.ref))).toEqual([]);

    const everything: LearningEvent[] = CONTENT.exercises.map((e) => ({ id: ids.reveal(e.id), type: 'reveal', at: 1, exerciseId: e.id }));
    const worn = select(CONTENT, everything, config, 'a');
    expect(worn.questions).toHaveLength(8);
    expect(worn.repeated).toBe(6);
    expect(worn.questions.filter((q) => q.kind === 'code').every((q) => !q.fresh)).toBe(true);
  });
});

describe('one interview from start to evidence', () => {
  const config: Config = { mode: 'standard', difficulty: 'mixed', goal: 'software' };

  it('keeps answers, grades once and records only what was shown', async () => {
    const factory = new IDBFactory();
    let repository = await open(factory);
    const id = await startInterview(repository, config);
    expect(await startInterview(repository, config)).toBe(id);
    const { start } = history(repository)[0];
    expect(start.deadline - start.at).toBe(30 * 60_000);

    const [right, wrong, blank] = start.questions.filter((q) => q.kind === 'code');
    const quiz = start.questions.filter((q) => q.kind === 'quiz');
    saveAnswer(repository, history(repository)[0], right.ref, exercise(right.ref).reference);
    saveAnswer(repository, history(repository)[0], wrong.ref, 'SELECT 1');
    saveAnswer(repository, history(repository)[0], quiz[0].ref, String((quizById(quiz[0].ref)!.answer + 1) % 4));

    // A reload keeps the session and its answers.
    await new Promise((r) => setTimeout(r, 20));
    repository = await open(factory);
    expect(history(repository)[0].end).toBeNull();

    // Backing up an unfinished interview and restoring it keeps both.
    const data = () => {
      const s = repository.getSnapshot();
      return { events: s.events, drafts: Object.values(s.drafts), positions: [] };
    };
    const active = parseBackup(createBackup(data(), CONTENT, Date.now()), CONTENT, Date.now());
    expect(active.ok && active.data.events.some((e) => e.type === 'interview')).toBe(true);
    expect(active.ok && active.data.drafts.length).toBe(3);

    await finishInterview(repository, history(repository)[0]);
    saveAnswer(repository, history(repository)[0], blank.ref, 'SELECT 2');
    expect(await finishInterview(repository, history(repository)[0])).toBe(false);

    // A fault in the application keeps the answer and allows another try.
    await grade(repository, id, async () => {
      throw new Error('engine gone');
    });
    let session = history(repository)[0];
    expect(session.result!.results.filter((r) => r.outcome === 'retry')).toHaveLength(2);
    expect(repository.getSnapshot().events.filter((e) => e.type === 'attempt')).toEqual([]);
    expect(score(CONTENT, session)!.pending).toBe(2);

    const execute = await directExecutor();
    await grade(repository, id, execute);
    await grade(repository, id, execute);
    session = history(repository)[0];
    const events = repository.getSnapshot().events;
    const outcome = (ref: string) => session.result!.results.find((r) => r.ref === ref)!.outcome;
    expect([outcome(right.ref), outcome(wrong.ref), outcome(blank.ref), outcome(quiz[0].ref), outcome(quiz[1].ref)]).toEqual(
      ['correct', 'incorrect', 'unanswered', 'incorrect', 'unanswered'],
    );
    expect(score(CONTENT, session)).toMatchObject({ points: 10, max: 40, correct: 1, incorrect: 2, unanswered: 2, pending: 0 });
    expect(events.filter((e) => e.type === 'attempt').map((e) => 'exerciseId' in e && e.exerciseId).sort()).toEqual([right.ref, wrong.ref].sort());
    expect(events.filter((e) => e.type === 'quiz')).toHaveLength(1);
    const seen = records(CONTENT, events);
    expect(seen.get(right.ref)!.solvedUnaided).toBe(true);
    expect(seen.get(blank.ref)!.submissions).toBe(0);
    expect(mistakes(CONTENT, events).some((g) => g.exercises.includes(wrong.ref))).toBe(true);
    expect(skills(CONTENT, events, Date.now()).every((s) => s.provisionalAt === null)).toBe(true);

    const notes = feedback(CONTENT, events, session, Date.now());
    expect(notes.practise.length).toBeGreaterThan(0);
    expect(notes.links.length).toBeGreaterThan(0);

    const done = parseBackup(createBackup(data(), CONTENT, Date.now()), CONTENT, Date.now());
    expect(done.ok).toBe(true);
    const restored = await open();
    expect(done.ok && (await restored.restore(done.data))).toBe(true);
    expect(score(CONTENT, history(restored)[0])).toEqual(score(CONTENT, session));

    // Theory answered wrongly is recommended, and leaves the plan once re-read.
    const [topic] = theoryToRevise(events);
    expect(topic.topic).toBe(quizById(quiz[0].ref)!.topic);
    const now = Date.now();
    const item = activities(CONTENT, events, now).find((a) => a.kind === 'theory')!;
    expect(item.href).toBe(`/theory/#${topic.topic}`);
    const plan = dailyPlan(CONTENT, events, now);
    expect(isEvent(planEvent(plan, [{ ...item }], now))).toBe(true);
    const read: LearningEvent = { id: ids.archive(item.key), type: 'archive', at: now + 1, key: item.key, archived: true };
    expect(theoryToRevise([...events, read])).toEqual([]);
  });

  it('finalises at the deadline with the answers saved before it', async () => {
    const repository = await open();
    const past = Date.now() - 20 * 60_000;
    await repository.record({
      id: ids.interview('old'), type: 'interview', sessionId: 'old', at: past, deadline: past + 15 * 60_000, mode: 'quick', difficulty: 'easy', goal: 'general',
      questions: select(CONTENT, [], { mode: 'quick', difficulty: 'easy', goal: 'general' }, 'x').questions,
    });
    const session = history(repository)[0];
    saveAnswer(repository, session, session.start.questions[0].ref, 'SELECT 1');
    await finishInterview(repository, session);
    const { end } = history(repository)[0];
    expect(end).toMatchObject({ reason: 'expired', at: session.start.deadline });
    expect(end!.answers.every((a) => a.answer === '')).toBe(true);
  });

  it('compares only interviews of the same kind', () => {
    const make = (id: string, mode: 'quick' | 'full', at: number): LearningEvent[] => [
      { id: ids.interview(id), type: 'interview', sessionId: id, at, deadline: at + 1, mode, difficulty: 'mixed', goal: 'general', questions: [{ ref: 'iv-long-tracks', kind: 'code', version: 1, fresh: true }] },
      { id: ids.interviewEnd(id), type: 'interview-end', sessionId: id, at, reason: 'finished', answers: [] },
      { id: ids.interviewResult(id), type: 'interview-result', sessionId: id, at, results: [{ ref: 'iv-long-tracks', outcome: 'correct' }] },
    ];
    expect(comparable(CONTENT, sessions([...make('a', 'quick', 1), ...make('b', 'full', 2)]))).toEqual([]);
    expect(comparable(CONTENT, sessions([...make('a', 'quick', 1), ...make('c', 'quick', 3)]))).toHaveLength(1);
  });
});
