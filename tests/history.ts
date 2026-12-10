/** Synthetic but varied histories for performance measurement. Deterministic. */
import { CONTENT } from '../src/content';
import { ids, STAGES, type LearningEvent, type Verdict } from '../src/learning/events';
import type { BackupData } from '../src/storage/backup';

export const HISTORY_END = Date.UTC(2026, 5, 1);

export function history(size: number, seed = 7): BackupData {
  let state = seed;
  const random = (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % n;
  };
  const pick = <T>(list: readonly T[]) => list[random(list.length)];
  const exercises = CONTENT.exercises.filter((e) => e.concepts.length);
  const events: LearningEvent[] = [
    { id: ids.preferences, type: 'preferences', at: HISTORY_END - 400 * 86_400_000, preferences: { experience: 'basic', goal: 'general', deadline: null, minutes: 30 } },
  ];
  // Replaced lesson visits cost extra turns, hence the margin before the end.
  const step = Math.floor((365 * 86_400_000) / (size * 1.2));
  for (let i = 1; events.length < size; i++) {
    const at = HISTORY_END - 365 * 86_400_000 + i * step;
    const e = pick(exercises);
    const kind = random(20);
    if (kind === 0) {
      const unit = pick(CONTENT.units);
      const stage = pick(STAGES);
      const id = ids.lesson(unit.id, stage);
      const found = events.findIndex((x) => x.id === id);
      if (found >= 0) events.splice(found, 1);
      events.push({ id, type: 'lesson', at, unitId: unit.id, stage });
    } else if (kind === 1) {
      events.push({ id: ids.hint(e.id, 1, String(i)), type: 'hint', at, exerciseId: e.id, level: 1 });
    } else {
      const verdict: Verdict = kind < 9 ? 'accepted' : kind < 17 ? 'wrong_answer' : 'syntax_error';
      const base = verdict === 'accepted' ? e.reference : e.wrong.length ? pick(e.wrong).sql : e.reference;
      const sql = `${base} -- attempt ${i}`;
      const failed = verdict === 'wrong_answer' ? e.datasets.filter(() => random(2)).map((d) => d.id) : [];
      events.push({
        id: ids.attempt(e.id, e.version, sql, verdict), type: 'attempt', at, exerciseId: e.id, version: e.version, sql, verdict,
        passed: verdict === 'accepted' ? e.datasets.length : e.datasets.length - failed.length, total: e.datasets.length, failedTags: [], failed,
        ...(verdict === 'wrong_answer'
          ? { diff: failed.slice(0, 5).map((dataset) => ({ dataset, type: 'rows' as const, expected: 3, actual: 4, missing: ["(1, 'Ana')"], extra: ["(2, 'Bo')", '(3, NULL)'] })) }
          : {}),
      });
    }
  }
  return {
    events,
    drafts: exercises.slice(0, 20).map((e) => ({ exerciseId: e.id, sql: e.reference, updatedAt: HISTORY_END })),
    positions: CONTENT.units.map((u) => ({ unitId: u.id, stage: 'demo', step: 1, updatedAt: HISTORY_END })),
  };
}
