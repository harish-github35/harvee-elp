/** Pure scoring. No database, no clock: easy to unit test. 1 point per question, no pass mark. */

export interface ScoringQuestion {
  id: string;
  correctOptionId: string;
}

export interface ScoringAnswer {
  questionId: string;
  selectedOptionId: string;
}

export interface Score {
  score: number;
  total: number;
  /** 0 to 100, rounded to 2 decimals. */
  percentage: number;
}

export function scoreAnswers(questions: ScoringQuestion[], answers: ScoringAnswer[]): Score {
  const selectedByQuestion = new Map<string, string>();
  for (const a of answers) selectedByQuestion.set(a.questionId, a.selectedOptionId);

  let score = 0;
  for (const q of questions) {
    if (selectedByQuestion.get(q.id) === q.correctOptionId) score += 1;
  }
  const total = questions.length;
  const percentage = total === 0 ? 0 : Math.round((score / total) * 10000) / 100;
  return { score, total, percentage };
}

/** The payload wins: a later answer for the same question replaces the saved one. */
export function mergeAnswers(saved: ScoringAnswer[], payload: ScoringAnswer[]): ScoringAnswer[] {
  const byQuestion = new Map<string, ScoringAnswer>();
  for (const a of saved) byQuestion.set(a.questionId, a);
  for (const a of payload) byQuestion.set(a.questionId, a);
  return [...byQuestion.values()];
}
