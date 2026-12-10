import { describe, expect, it } from 'vitest';
import { OPEN } from '../../src/components/catalogue';
import { browse, DEFAULT_VIEW, hasFilters, PAGE_SIZE, type Status, type View } from '../../src/components/library';

const view = (patch: Partial<View> = {}): View => ({ ...DEFAULT_VIEW, ...patch });
const untouched = (): Status => 'new';

describe('exercise library', () => {
  it('pages through every open exercise exactly once', () => {
    const { pages, total } = browse(OPEN, view(), untouched);
    const seen = Array.from({ length: pages }, (_, i) => browse(OPEN, view({ page: i + 1 }), untouched).rows).flat();
    expect(total).toBe(OPEN.length);
    expect(pages).toBe(Math.ceil(OPEN.length / PAGE_SIZE));
    expect(seen).toEqual(OPEN);
  });

  it('filters and searches the whole library, not one page', () => {
    const last = OPEN[OPEN.length - 1];
    expect(browse(OPEN, view({ search: last.title }), untouched).rows).toContain(last);
    const hard = browse(OPEN, view({ level: 'hard' }), untouched);
    expect(hard.total).toBe(OPEN.filter((e) => e.difficulty === 'hard').length);
    expect(browse(OPEN, view({ topic: 'windows' }), untouched).rows.every((e) => e.area === 'windows')).toBe(true);
    const solved = browse(OPEN, view({ status: 'solved' }), (id) => (id === last.id ? 'solved' : 'new'));
    expect(solved.rows).toEqual([last]);
  });

  it('finds an exercise by a concept it uses', () => {
    expect(browse(OPEN, view({ search: 'recursive' }), untouched).total).toBeGreaterThan(0);
  });

  it('sorts before paging', () => {
    const titles = OPEN.map((e) => e.title).sort((a, b) => a.localeCompare(b));
    expect(browse(OPEN, view({ sort: 'title', page: 2 }), untouched).rows.map((e) => e.title)).toEqual(titles.slice(PAGE_SIZE, PAGE_SIZE * 2));
    expect(browse(OPEN, view({ sort: 'hardest' }), untouched).rows[0].difficulty).toBe('hard');
  });

  it('keeps the page in range and reports an empty result', () => {
    expect(browse(OPEN, view({ page: 99 }), untouched).page).toBe(Math.ceil(OPEN.length / PAGE_SIZE));
    expect(browse(OPEN, view({ search: 'no such words' }), untouched)).toMatchObject({ total: 0, pages: 1, page: 1, rows: [] });
    expect(hasFilters(view({ sort: 'title', page: 3 }))).toBe(false);
    expect(hasFilters(view({ level: 'easy' }))).toBe(true);
  });
});
