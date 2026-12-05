import { Types, trusted } from 'mongoose';
import { AppError } from '../../lib/errors.js';
import { Test } from '../tests/test.model.js';
import { Attempt, type AttemptDoc } from './attempt.model.js';
import { scoreAnswers, type ScoringAnswer, type ScoringQuestion } from './scoring.js';

/** An attempt may still be saved or submitted this long after its deadline (network lag). */
export const GRACE_MS = 30_000;
const MAX_ATTEMPTS = 5;

export function toScoringQuestions(
  questions: { _id: Types.ObjectId; correctOptionId: Types.ObjectId }[],
): ScoringQuestion[] {
  return questions.map((q) => ({
    id: q._id.toString(),
    correctOptionId: q.correctOptionId.toString(),
  }));
}

function toScoringAnswers(answers: AttemptDoc['answers']): ScoringAnswer[] {
  return answers.map((a) => ({
    questionId: a.questionId.toString(),
    selectedOptionId: a.selectedOptionId.toString(),
  }));
}

interface FinalizeOptions {
  autoSubmitted: boolean;
  /** Receives the saved answers and returns the answers to score (to merge a final payload). */
  merge?: (saved: ScoringAnswer[]) => ScoringAnswer[];
}

/**
 * Scores and submits an attempt. The status flip is atomic: it only matches an attempt that is
 * still in_progress AND whose saved answers are exactly what we scored. If an autosave slips in
 * between, we reload and score again. If someone else already submitted it, returns null.
 */
export async function finalizeAttempt(
  attemptId: Types.ObjectId | string,
  questions: ScoringQuestion[],
  { autoSubmitted, merge }: FinalizeOptions,
): Promise<AttemptDoc | null> {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const current = await Attempt.findById(attemptId);
    if (!current || current.status !== 'in_progress') return null;

    const saved = toScoringAnswers(current.answers);
    const finalAnswers = merge ? merge(saved) : saved;
    const result = scoreAnswers(questions, finalAnswers);

    const updated = await Attempt.findOneAndUpdate(
      {
        _id: current._id,
        status: 'in_progress',
        answers: current.answers.map((a) => ({
          questionId: a.questionId,
          selectedOptionId: a.selectedOptionId,
        })),
      },
      {
        $set: {
          status: 'submitted',
          autoSubmitted,
          answers: finalAnswers.map((a) => ({
            questionId: new Types.ObjectId(a.questionId),
            selectedOptionId: new Types.ObjectId(a.selectedOptionId),
          })),
          ...result,
        },
      },
      { returnDocument: 'after' },
    );
    if (updated) return updated;
  }
  throw AppError.conflict('The attempt kept changing while it was being submitted. Please retry.');
}

/**
 * Auto-submits every in_progress attempt whose deadline plus grace has passed, using the answers
 * saved so far. There is no background job: this runs before reads that depend on it.
 * Pass `studentId` to limit it to one student. Safe to run twice at once.
 */
export async function finalizeExpired({
  studentId,
  now = new Date(),
}: { studentId?: string; now?: Date } = {}): Promise<number> {
  const cutoff = new Date(now.getTime() - GRACE_MS);
  const filter: Record<string, unknown> = {
    status: 'in_progress',
    expiresAt: trusted({ $lt: cutoff }),
    ...(studentId ? { student: studentId } : {}),
  };

  const questionsByTest = new Map<string, ScoringQuestion[]>();
  let finalized = 0;

  for await (const attempt of Attempt.find(filter as never).cursor() as AsyncIterable<AttemptDoc>) {
    const key = attempt.test.toString();
    let questions = questionsByTest.get(key);
    if (!questions) {
      const test = await Test.findById(attempt.test);
      if (!test) continue;
      questions = toScoringQuestions(test.questions);
      questionsByTest.set(key, questions);
    }
    if (await finalizeAttempt(attempt._id, questions, { autoSubmitted: true })) finalized += 1;
  }
  return finalized;
}
