import { describe, expect, it } from 'vitest';
import { mergeAnswers, scoreAnswers } from '../src/modules/attempts/scoring.js';

const questions = [
  { id: 'q1', correctOptionId: 'a1' },
  { id: 'q2', correctOptionId: 'b2' },
  { id: 'q3', correctOptionId: 'c3' },
];

describe('scoreAnswers', () => {
  it('gives 1 point per correct answer', () => {
    const r = scoreAnswers(questions, [
      { questionId: 'q1', selectedOptionId: 'a1' },
      { questionId: 'q2', selectedOptionId: 'WRONG' },
      { questionId: 'q3', selectedOptionId: 'c3' },
    ]);
    expect(r).toEqual({ score: 2, total: 3, percentage: 66.67 });
  });

  it('counts unanswered questions as wrong', () => {
    expect(scoreAnswers(questions, [])).toEqual({ score: 0, total: 3, percentage: 0 });
    expect(scoreAnswers(questions, [{ questionId: 'q2', selectedOptionId: 'b2' }])).toEqual({
      score: 1,
      total: 3,
      percentage: 33.33,
    });
  });

  it('scores 100% when everything is right', () => {
    const all = questions.map((q) => ({ questionId: q.id, selectedOptionId: q.correctOptionId }));
    expect(scoreAnswers(questions, all)).toEqual({ score: 3, total: 3, percentage: 100 });
  });

  it('ignores answers to questions that are not in the test', () => {
    const r = scoreAnswers(questions, [{ questionId: 'ghost', selectedOptionId: 'a1' }]);
    expect(r.score).toBe(0);
  });

  it('a correct option id for the wrong question does not score', () => {
    const r = scoreAnswers(questions, [{ questionId: 'q1', selectedOptionId: 'b2' }]);
    expect(r.score).toBe(0);
  });

  it('an empty test scores 0 of 0 without dividing by zero', () => {
    expect(scoreAnswers([], [])).toEqual({ score: 0, total: 0, percentage: 0 });
  });

  it('uses the last answer if a question appears twice', () => {
    const r = scoreAnswers(questions, [
      { questionId: 'q1', selectedOptionId: 'a1' },
      { questionId: 'q1', selectedOptionId: 'nope' },
    ]);
    expect(r.score).toBe(0);
  });
});

describe('mergeAnswers', () => {
  it('lets the payload override saved answers and keeps the rest', () => {
    const merged = mergeAnswers(
      [
        { questionId: 'q1', selectedOptionId: 'old' },
        { questionId: 'q2', selectedOptionId: 'keep' },
      ],
      [
        { questionId: 'q1', selectedOptionId: 'new' },
        { questionId: 'q3', selectedOptionId: 'added' },
      ],
    );
    expect(merged).toHaveLength(3);
    expect(merged.find((a) => a.questionId === 'q1')?.selectedOptionId).toBe('new');
    expect(merged.find((a) => a.questionId === 'q2')?.selectedOptionId).toBe('keep');
  });
});
