import { describe, expect, it } from 'vitest';
import { calcProgress, mean } from '../src/modules/attempts/progress.js';

describe('calcProgress', () => {
  it('is submitted attempts / active tests, with the mean score', () => {
    expect(calcProgress({ activeTestCount: 3, percentages: [100, 0] })).toEqual({
      activeTestCount: 3,
      submittedCount: 2,
      progressPercentage: 66.67,
      averagePercentage: 50,
    });
  });

  it('is 0% with no average when nothing is submitted', () => {
    expect(calcProgress({ activeTestCount: 4, percentages: [] })).toEqual({
      activeTestCount: 4,
      submittedCount: 0,
      progressPercentage: 0,
      averagePercentage: null,
    });
  });

  it('is 100% when every active test is submitted', () => {
    const p = calcProgress({ activeTestCount: 2, percentages: [50, 100] });
    expect(p.progressPercentage).toBe(100);
    expect(p.averagePercentage).toBe(75);
  });

  it('does not divide by zero when the course has no active tests', () => {
    expect(calcProgress({ activeTestCount: 0, percentages: [] })).toEqual({
      activeTestCount: 0,
      submittedCount: 0,
      progressPercentage: 0,
      averagePercentage: null,
    });
  });

  it('rounds to 2 decimals', () => {
    expect(calcProgress({ activeTestCount: 3, percentages: [33.33] }).progressPercentage).toBe(
      33.33,
    );
    expect(
      calcProgress({ activeTestCount: 6, percentages: [10, 20, 30, 40, 50, 66.67] }),
    ).toMatchObject({
      progressPercentage: 100,
      averagePercentage: 36.11,
    });
  });
});

describe('mean', () => {
  it('is null for no values and the average otherwise', () => {
    expect(mean([])).toBeNull();
    expect(mean([10])).toBe(10);
    expect(mean([0, 100, 50])).toBe(50);
  });
});
