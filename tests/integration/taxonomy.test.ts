/**
 * Every authored wrong solution is graded for real and classified. The snapshot
 * was read line by line: a change to it is a change in what students are told.
 */
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content';
import { evaluate } from '../../src/grading/evaluate';
import { summarise } from '../../src/learning/diff';
import { classify } from '../../src/learning/taxonomy';
import { directExecutor } from '../helpers';

describe('mistake classification of authored wrong solutions', () => {
  it('names only the reviewed patterns, and says "uncertain" for the rest', async () => {
    const execute = await directExecutor();
    const precise: string[] = [];
    let uncertain = 0;
    for (const e of CONTENT.exercises) {
      for (const w of e.wrong) {
        const report = await evaluate(e, w.sql, execute);
        const found = classify(e, CONTENT.units, {
          sql: w.sql,
          failed: report.datasets.filter((d) => d.verdict !== 'accepted').map((d) => d.datasetId),
          diff: summarise(report),
        });
        if (found.certainty === 'uncertain') uncertain++;
        else precise.push(`${e.id} | ${w.mistake} => ${found.key} (${found.certainty})`);
      }
    }
    expect({ uncertain, precise }).toMatchSnapshot();
  }, 60_000);

  it('never names a pattern when every dataset fails and the query shows nothing', () => {
    const e = CONTENT.exercises.find((x) => x.id === 'leftjoin-department-headcount')!;
    const found = classify(e, CONTENT.units, { sql: 'SELECT name, 1 FROM departments', failed: e.datasets.map((d) => d.id) });
    expect(found).toMatchObject({ certainty: 'uncertain', key: `general:${e.id}` });
  });
});
