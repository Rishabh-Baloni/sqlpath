import { describe, expect, it } from 'vitest';
import { EXERCISES, UNITS } from '../../src/content';
import { DIAGNOSTIC, LADDERS } from '../../src/content/diagnostic';
import { ADVANCED_DIAGNOSTIC } from '../../src/content/diagnosticAdvanced';
import { curriculumProblems, diagnosticProblems, lessonProblems } from '../../src/content/validate';
import { directExecutor } from '../helpers';

describe('curriculum content', () => {
  it('links lessons and exercises correctly', () => {
    expect(curriculumProblems(EXERCISES, UNITS)).toEqual([]);
  });

  it('shows only results that the engine really produces', async () => {
    expect(await lessonProblems(UNITS, await directExecutor())).toEqual([]);
  });

  it('has diagnostic questions with exactly one verified answer, separate from practice', async () => {
    expect(await diagnosticProblems([...DIAGNOSTIC, ...ADVANCED_DIAGNOSTIC], LADDERS, EXERCISES, await directExecutor())).toEqual([]);
  });
});
