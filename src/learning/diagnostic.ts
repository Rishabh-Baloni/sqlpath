/** Which placement question to ask next. Derived from the answers, so stopping and resuming is free. */
import type { AreaId } from '../content/curriculum';
import type { DiagnosticItem } from '../content/diagnostic';
import type { Content } from './evidence';
import type { Experience, LearningEvent } from './events';

export function answers(events: LearningEvent[]): Map<string, boolean> {
  return new Map(events.flatMap((e) => (e.type === 'diagnostic' ? [[e.itemId, e.correct] as const] : [])));
}

export function nextQuestion(content: Content, events: LearningEvent[], experience: Experience | null): DiagnosticItem | null {
  const given = answers(events);
  const item = (id: string) => content.diagnostic.find((d) => d.id === id)!;
  const experienced = experience === 'intermediate' || experience === 'revising';
  const start = experienced ? 1 : 0;

  for (const ladder of content.ladders) {
    let level = start;
    for (;;) {
      const id = ladder.levels[level];
      if (!given.has(id)) return item(id);
      if (given.get(id)) {
        if (level === 2) break;
        level++;
        continue;
      }
      // Missed: narrow down the cause, then check the easier question if it was skipped over.
      const probe = ladder.probes[id];
      if (probe && !given.has(probe)) return item(probe);
      if (level > 0 && !given.has(ladder.levels[level - 1])) return item(ladder.levels[level - 1]);
      break;
    }
    // Whether to go on to the next, dependent area.
    const [first, second] = ladder.levels;
    const basics = given.get(first) ?? (experienced && given.get(second) === true);
    const enough = experience === 'new' ? basics && given.get(second) === true : basics;
    if (!enough) return null;
  }
  return null;
}

/** Questions that belong to the placement itself; the optional topic checks do not. */
const placement = (content: Content) => new Set(content.ladders.flatMap((l) => [...l.levels, ...Object.values(l.probes)]));

/** Optional checks for later topics that have not been answered yet. */
export function extraChecks(content: Content, events: LearningEvent[]): DiagnosticItem[] {
  const given = answers(events);
  const core = placement(content);
  return content.diagnostic.filter((d) => !core.has(d.id) && !given.has(d.id));
}

export function diagnosticState(content: Content, events: LearningEvent[], experience: Experience | null) {
  const core = placement(content);
  const given = new Map([...answers(events)].filter(([id]) => core.has(id)));
  const lastAnswer = Math.max(0, ...events.flatMap((e) => (e.type === 'diagnostic' && core.has(e.itemId) ? [e.at] : [])));
  const end = events.find((e) => e.type === 'diagnostic-end');
  const ended = end && end.at >= lastAnswer ? (end.type === 'diagnostic-end' ? end.reason : null) : null;
  const next = nextQuestion(content, events, experience);
  return {
    answered: given.size,
    next: ended ? null : next,
    /** Nothing more to ask, or the student chose to finish. */
    finished: given.size > 0 && (!next || ended === 'stopped'),
    skipped: ended === 'skipped',
    inProgress: given.size > 0 && !!next && !ended,
    areas: new Set<AreaId>([...given.keys()].map((id) => content.diagnostic.find((d) => d.id === id)?.area).filter((a): a is AreaId => !!a)),
  };
}
