import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../../src/content';
import type { Exercise } from '../../src/content/types';
import { validateContent } from '../../src/content/validate';
import { directExecutor } from '../helpers';

describe('exercise content', () => {
  it('passes validation: references, alternatives, wrong answers, hardcoded and empty answers', async () => {
    expect(await validateContent(EXERCISES, await directExecutor())).toEqual([]);
  });

  it('rejects broken content', async () => {
    const execute = await directExecutor();
    const base = EXERCISES[0];
    const broken = (change: Partial<Exercise>) => validateContent([{ ...base, ...change }], execute);
    const [sample, second, third] = base.datasets;

    expect((await validateContent([base, base], execute)).join()).toContain('duplicate exercise id');
    expect((await broken({ reference: 'SELECT name, salary FROM nowhere' })).join()).toContain('reference failed');
    expect((await broken({ datasets: [{ ...sample, expected: [['x', 1]] }, second, third] })).join()).toContain('does not match');
    expect((await broken({ datasets: [{ ...sample, data: { ghosts: [] } }, second, third] })).join()).toContain('unknown table');
    expect((await broken({ datasets: [sample] })).join()).toContain('at least two further datasets');
    expect((await broken({ wrong: [...base.wrong, { sql: base.reference, mistake: 'actually right' }] })).join()).toContain('actually right');
  });
});
