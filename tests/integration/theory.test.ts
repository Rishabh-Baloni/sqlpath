import { describe, expect, it } from 'vitest';
import { CONCEPT_INFO } from '../../src/content/curriculum';
import { INTERVIEW_QUIZ } from '../../src/content/interviewQuiz';
import { QUIZ as LESSON_QUIZ, THEORY_TOPICS } from '../../src/content/theory';
import { EXERCISES, UNITS } from '../../src/content';
import { PATTERNS } from '../../src/content/patterns';
import { directExecutor } from '../helpers';

const QUIZ = [...LESSON_QUIZ, ...INTERVIEW_QUIZ];

describe('theory content', () => {
  it('is well formed', () => {
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(QUIZ.length);
    for (const q of QUIZ) {
      expect(q.id).toMatch(/^[a-z0-9-]{1,80}$/);
      expect(THEORY_TOPICS.map((t) => t.id)).toContain(q.topic);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options[q.answer]).toBeDefined();
      if (q.concept) expect(CONCEPT_INFO).toHaveProperty(q.concept);
      if (q.format !== 'choice') expect(q.check).toBeDefined();
    }
    for (const t of THEORY_TOPICS) expect(QUIZ.some((q) => q.topic === t.id), t.id).toBe(true);
  });

  it('agrees with what the engine does', async () => {
    const execute = await directExecutor();
    const rows = async (setupSql: string, sql: string) => {
      const out = await execute({ setupSql, sql, mode: 'readonly', sessionKey: null });
      return out.status === 'ok' ? out.rows.map((r) => r.map((v) => (typeof v === 'bigint' ? Number(v) : v))) : out.status;
    };
    for (const q of QUIZ) {
      if (!q.check) continue;
      if (q.format === 'debug') {
        for (const [i, option] of q.options.entries()) {
          const same = JSON.stringify(await rows(q.check.setup, option)) === JSON.stringify(q.check.result);
          expect(same, `${q.id} option ${i}`).toBe(i === q.answer);
        }
      } else {
        expect(await rows(q.check.setup, q.check.sql ?? q.code!), q.id).toEqual(q.check.result);
      }
    }
    for (const topic of THEORY_TOPICS) {
      for (const demo of topic.demos ?? []) expect(Array.isArray(await rows(demo.setup, demo.sql)), demo.title).toBe(true);
    }
  });

  it('shows the plans its notes describe', async () => {
    const execute = await directExecutor();
    const detail: string[] = [];
    for (const demo of THEORY_TOPICS.find((t) => t.id === 'indexes')!.demos!) {
      const out = await execute({ setupSql: demo.setup, sql: demo.sql, mode: 'readonly', sessionKey: null });
      if (out.status === 'ok') detail.push(String(out.rows[0][3]));
    }
    expect(detail[0]).toMatch(/SEARCH orders USING INDEX/);
    expect(detail[1]).toMatch(/SCAN orders/);
    expect(detail[2]).toMatch(/SCAN orders/);
  });
});

describe('pattern library', () => {
  it('links only to lessons and to practice that does not use up assessments', () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    for (const p of PATTERNS) {
      expect(UNITS.map((u) => u.id), p.id).toContain(p.unit);
      for (const id of p.practice) {
        const found = EXERCISES.find((e) => e.id === id);
        expect(found?.role, `${p.id}: ${id}`).toMatch(/^(guided|independent)$/);
      }
    }
  });
});
