/** Records of the student's own choices. Kept outside components: they read the clock. */
import type { AreaId } from '../content/curriculum';
import { ids, type Preferences } from '../learning/events';
import { addDays, startOfDay } from '../learning/preferences';
import type { ProgressRepository } from '../storage/repository';

export function savePreferences(repository: ProgressRepository, preferences: Preferences) {
  return repository.record({ id: ids.preferences, type: 'preferences', at: Date.now(), preferences });
}

/** Hides an activity until tomorrow. */
export function notToday(repository: ProgressRepository, key: string) {
  const now = Date.now();
  return repository.record({ id: ids.defer(key), type: 'defer', at: now, key, until: startOfDay(addDays(now, 1)) });
}

export function chooseTopic(repository: ProgressRepository, area: AreaId | null) {
  return repository.record({ id: ids.focus, type: 'focus', at: Date.now(), area });
}

export function skipExplanation(repository: ProgressRepository, unitId: string) {
  return repository.record({ id: ids.skip(unitId), type: 'skip', at: Date.now(), unitId });
}

export function endDiagnostic(repository: ProgressRepository, reason: 'skipped' | 'stopped') {
  return repository.record({ id: ids.diagnosticEnd, type: 'diagnostic-end', at: Date.now(), reason });
}

export function answerDiagnostic(repository: ProgressRepository, itemId: string, correct: boolean, unsure = false) {
  return repository.record({ id: ids.diagnostic(itemId), type: 'diagnostic', at: Date.now(), itemId, correct, unsure });
}

export function answerQuiz(repository: ProgressRepository, itemId: string, correct: boolean) {
  return repository.record({ id: ids.quiz(itemId), type: 'quiz', at: Date.now(), itemId, correct });
}

export function markTheoryRead(repository: ProgressRepository, topic: string) {
  const key = `theory:${topic}`;
  return repository.record({ id: ids.archive(key), type: 'archive', at: Date.now(), key, archived: true });
}

export function markSeenQuestions(repository: ProgressRepository, itemIds: string[]) {
  const at = Date.now();
  for (const itemId of itemIds) void repository.record({ id: ids.seen(itemId), type: 'seen', at, itemId });
}
