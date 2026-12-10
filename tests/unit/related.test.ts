import { describe, expect, it } from 'vitest';
import { relatedMistakes } from '../../src/grading/feedback';

const datasets = [{ id: 'sample' }, { id: 'b', review: 'x' }, { id: 'c', review: 'y' }];
const results = (...failed: string[]) => datasets.map((d) => ({ datasetId: d.id, verdict: failed.includes(d.id) ? 'wrong_answer' : 'accepted' }));

describe('related lesson mistakes', () => {
  it('points to the mistake behind the data that failed', () => {
    expect(relatedMistakes(datasets, results('c'))).toEqual(['y']);
  });
  it('stays quiet when even the sample fails and has no mapping of its own', () => {
    expect(relatedMistakes(datasets, results('sample', 'b'))).toEqual([]);
  });
  it('stays quiet when nothing passed', () => {
    expect(relatedMistakes(datasets, results('sample', 'b', 'c'))).toEqual([]);
  });
});
