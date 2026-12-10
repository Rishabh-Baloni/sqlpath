/** Technique credit, interview prompts and failure descriptions. */
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { demonstrates } from '../../src/learning/demonstrates';
import { conceptEvidence } from '../../src/learning/concepts';
import { records, skills } from '../../src/learning/evidence';
import { ids, type LearningEvent } from '../../src/learning/events';

const exercise = (id: string) => CONTENT.exercises.find((e) => e.id === id)!;
const eligible = CONTENT.exercises.filter((e) => e.role === 'independent' || e.role === 'interview');

const solved = (id: string, sql: string): LearningEvent => ({
  id: ids.attempt(id, 1, sql, 'accepted'), type: 'attempt', at: 1, exerciseId: id, version: exercise(id).version, sql, verdict: 'accepted', passed: 3, total: 3, failedTags: [],
});
const status = (events: LearningEvent[]) => {
  const map = records(CONTENT, events);
  return conceptEvidence(CONTENT, events, map, skills(CONTENT, events, 2));
};

describe('technique credit', () => {
  it('is recognised in every reference solution that lists the technique', () => {
    const missed = CONTENT.exercises.flatMap((e) =>
      e.concepts.filter((c) => ![e.reference, ...e.alternatives].some((sql) => demonstrates(c, sql))).map((c) => `${e.id}: ${c}`),
    );
    expect(missed).toEqual([]);
  });

  it('is not given for solving the problem another way', () => {
    const e = exercise('ind-win-best-per-region');
    const window = status([solved(e.id, e.reference)]);
    expect(window.ranking.status).toBe('demonstrated');
    const other = status([solved(e.id, 'SELECT region, rep, month, amount FROM sales s WHERE amount = (SELECT max(amount) FROM sales t WHERE t.region = s.region)')]);
    expect(other.ranking.status).toBe('limited');
    expect(other.partition.status).toBe('limited');
    expect(other.select.status).toBe('demonstrated');
  });

  it('tells a correlated subquery from an independent one', () => {
    expect(demonstrates('correlated', 'SELECT * FROM t WHERE v > (SELECT avg(v) FROM t u WHERE u.g = t.g)')).toBe(true);
    expect(demonstrates('correlated', 'SELECT * FROM t WHERE v > (SELECT avg(u.v) FROM t u)')).toBe(false);
    expect(demonstrates('ranking', "SELECT 'rank(' FROM t -- dense_rank(")).toBe(false);
  });
});

describe('questions used for interviews', () => {
  it('do not name the technique to use', () => {
    const technique = /\b((left|inner|outer|cross|self)[ -]join|group by|having|window|partition|rank\(|dense_rank|row_number|lag|lead\(|cte|common table|recursive|subquery|exists|union|except|intersect|coalesce|case when|over \()\b/i;
    expect(eligible.filter((e) => technique.test(`${e.prompt} ${e.rules.join(' ')}`)).map((e) => e.id)).toEqual([]);
  });

  it('say what failing each dataset suggests, except the two that never did', () => {
    const silent = eligible.filter((e) => !e.datasets.some((d) => d.hint)).map((e) => e.id);
    expect(silent).toEqual([]);
  });
});
