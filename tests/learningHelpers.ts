import { CONTENT } from '../src/content';
import { startPurpose } from '../src/learning/evidence';
import { ids, REPLACEABLE, type LearningEvent, type LessonStage, type Verdict } from '../src/learning/events';

type NewEvent = LearningEvent extends infer E ? (E extends LearningEvent ? Omit<E, 'at'> & { at?: number } : never) : never;

export const HOUR = 3_600_000;

/** Builds a history the way the application does, with an explicit clock. */
export class Student {
  events: LearningEvent[] = [];
  private tries = 0;

  constructor(public now = 1_000_000) {}

  /** Stores like the repository: replaceable records are overwritten, others keep the first. */
  add(event: NewEvent) {
    if (!REPLACEABLE.has(event.type) && this.events.some((e) => e.id === event.id)) return this;
    this.events = [...this.events.filter((e) => e.id !== event.id), { at: this.tick(), ...event } as LearningEvent];
    return this;
  }
  /** A submission with the failing datasets recorded. */
  attempt(exerciseId: string, verdict: Verdict, sql: string, failed?: string[]) {
    return this.add({ id: ids.attempt(exerciseId, 1, sql, verdict), type: 'attempt', exerciseId, version: 1, sql, verdict, passed: 0, total: 3, failedTags: [], failed });
  }
  private tick() {
    return (this.now += 1000);
  }
  submit(exerciseId: string, verdict: Verdict = 'accepted', sql = `query ${++this.tries}`) {
    this.add({ id: ids.attempt(exerciseId, 1, sql, verdict), type: 'attempt', exerciseId, version: 1, sql, verdict, passed: 0, total: 3, failedTags: [] });
    return this;
  }
  solve(...exerciseIds: string[]) {
    exerciseIds.forEach((id) => this.submit(id));
    return this;
  }
  fail(exerciseId: string, times = 3) {
    for (let i = 0; i < times; i++) this.submit(exerciseId, 'wrong_answer');
    return this;
  }
  hint(exerciseId: string, level: 1 | 2 | 3 = 1) {
    this.add({ id: ids.hint(exerciseId, level), type: 'hint', exerciseId, level });
    return this;
  }
  reveal(exerciseId: string) {
    this.add({ id: ids.reveal(exerciseId), type: 'reveal', exerciseId });
    return this;
  }
  start(exerciseId: string) {
    const exercise = CONTENT.exercises.find((e) => e.id === exerciseId)!;
    const purpose = startPurpose(CONTENT, this.events, exercise, this.now);
    this.add({ id: ids.start(exerciseId), type: 'start', exerciseId, purpose });
    return this;
  }
  read(unitId: string, ...stages: LessonStage[]) {
    for (const stage of stages.length ? stages : (['idea', 'demo', 'try', 'mistakes'] as LessonStage[])) {
      this.add({ id: ids.lesson(unitId, stage), type: 'lesson', unitId, stage });
    }
    return this;
  }
  wait(hours: number) {
    this.now += hours * HOUR;
    return this;
  }
}
