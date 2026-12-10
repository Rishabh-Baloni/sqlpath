/** Searching, filtering, sorting and paging for the Exercise Library. */
import { area, CONCEPTS, type AreaId } from '../content/curriculum';
import type { Exercise } from '../content/types';
import type { ExerciseRecord } from '../learning/evidence';

export type Status = 'solved' | 'assisted' | 'started' | 'new';
export type Sort = 'number' | 'title' | 'easiest' | 'hardest';

export interface View {
  search: string;
  topic: AreaId | '';
  level: Exercise['difficulty'] | '';
  status: Status | '';
  sort: Sort;
  page: number;
}

export const PAGE_SIZE = 20;
export const DEFAULT_VIEW: View = { search: '', topic: '', level: '', status: '', sort: 'number', page: 1 };
const RANK = { easy: 0, medium: 1, hard: 2 };

export const statusOf = (r: ExerciseRecord): Status =>
  r.solvedAt !== null ? (r.solvedUnaided ? 'solved' : 'assisted') : r.wrong || r.hintLevel || r.revealed ? 'started' : 'new';

export const topicOf = (e: Exercise) => (e.area ? area(e.area).title : 'Open practice');

export const hasFilters = (v: View) => !!(v.search.trim() || v.topic || v.level || v.status);

/** Applies the whole view to the whole library; only the last step cuts out one page. */
export function browse(exercises: Exercise[], view: View, statusFor: (id: string) => Status) {
  const words = view.search.trim().toLowerCase();
  const matches = exercises.filter(
    (e) =>
      (!view.topic || e.area === view.topic) &&
      (!view.level || e.difficulty === view.level) &&
      (!view.status || statusFor(e.id) === view.status) &&
      (!words || `${e.title} ${e.prompt} ${e.concepts.map((c) => CONCEPTS[c]).join(' ')}`.toLowerCase().includes(words)),
  );
  // Array sort is stable, so equal entries keep their library order.
  if (view.sort === 'title') matches.sort((a, b) => a.title.localeCompare(b.title));
  if (view.sort === 'easiest') matches.sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty]);
  if (view.sort === 'hardest') matches.sort((a, b) => RANK[b.difficulty] - RANK[a.difficulty]);

  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, view.page), pages);
  return { total: matches.length, pages, page, rows: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}
