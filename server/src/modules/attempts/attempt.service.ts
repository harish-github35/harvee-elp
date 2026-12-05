import { trusted, Types } from 'mongoose';
import { AppError } from '../../lib/errors.js';
import { Course } from '../courses/course.model.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { Test, type TestDoc } from '../tests/test.model.js';
import type { AnswerInput, SubmitInput } from './attempt.dto.js';
import { Attempt, type AttemptDoc } from './attempt.model.js';
import { finalizeAttempt, finalizeExpired, GRACE_MS, toScoringQuestions } from './finalize.js';
import { mergeAnswers, type ScoringAnswer } from './scoring.js';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

/** Another student's attempt is a 404, never a 403. */
async function requireOwnAttempt(studentId: string, attemptId: string): Promise<AttemptDoc> {
  const attempt = await Attempt.findOne({ _id: attemptId, student: studentId });
  if (!attempt) throw AppError.notFound('Attempt not found');
  return attempt;
}

const pastGrace = (attempt: AttemptDoc, now: Date): boolean =>
  now.getTime() > attempt.expiresAt.getTime() + GRACE_MS;

export interface StartResult {
  attempt: AttemptDoc;
  /** Loaded without correctOptionId. Safe to map for a student. */
  test: TestDoc;
}

/** Start the test, or resume the student's one attempt. There are no retakes. */
export async function startTest(
  studentId: string,
  testId: string,
  now = new Date(),
): Promise<StartResult> {
  await finalizeExpired({ studentId, now });

  // The projection means the correct answers never even reach this function.
  const test = await Test.findById(testId).select('-questions.correctOptionId');
  if (!test || !test.isActive) throw AppError.notFound('Test not found');
  if (!(await Course.exists({ _id: test.course, status: 'enabled' }))) {
    throw AppError.notFound('Test not found');
  }
  if (!(await Enrollment.exists({ student: studentId, course: test.course }))) {
    throw AppError.forbidden('Enroll in this course to take its tests');
  }

  const existing = await Attempt.findOne({ student: studentId, test: testId });
  if (existing) return resumeOrRefuse(existing, test);

  try {
    const attempt = await Attempt.create({
      student: studentId,
      test: testId,
      startedAt: now,
      expiresAt: new Date(now.getTime() + test.durationMinutes * 60_000),
    });
    return { attempt, test };
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    // Two starts at once: the unique index let one through. The other resumes it.
    const winner = await Attempt.findOne({ student: studentId, test: testId });
    if (!winner) throw err;
    return resumeOrRefuse(winner, test);
  }
}

function resumeOrRefuse(attempt: AttemptDoc, test: TestDoc): StartResult {
  if (attempt.status === 'submitted') {
    throw AppError.conflict('You have already submitted this test');
  }
  return { attempt, test };
}

function validateAgainstTest(test: TestDoc, answers: AnswerInput[]): void {
  for (const a of answers) {
    const question = test.questions.find((q) => q._id.toString() === a.questionId);
    if (!question) throw AppError.validation(`Unknown question: ${a.questionId}`);
    if (!question.options.some((o) => o._id.toString() === a.selectedOptionId)) {
      throw AppError.validation(`Option ${a.selectedOptionId} does not belong to that question`);
    }
  }
}

/** Save (or change) one answer. Allowed while in_progress and now <= expiresAt + 30s. */
export async function saveAnswer(
  studentId: string,
  attemptId: string,
  input: AnswerInput,
  now = new Date(),
): Promise<{ answer: AnswerInput; attempt: AttemptDoc }> {
  const attempt = await requireOwnAttempt(studentId, attemptId);
  if (attempt.status !== 'in_progress' || pastGrace(attempt, now)) {
    throw AppError.conflict('This attempt is closed, so answers can no longer be saved');
  }

  const test = await Test.findById(attempt.test).select('-questions.correctOptionId');
  if (!test) throw AppError.notFound('Test not found');
  validateAgainstTest(test, [input]);

  const questionId = new Types.ObjectId(input.questionId);
  const selectedOptionId = new Types.ObjectId(input.selectedOptionId);
  // The status and deadline are part of each update's filter, so a submit or the deadline
  // cannot slip in between the check above and the write.
  const open = {
    _id: attempt._id,
    status: 'in_progress' as const,
    expiresAt: trusted({ $gte: new Date(now.getTime() - GRACE_MS) }),
  };

  for (let i = 0; i < 3; i++) {
    const replaced = await Attempt.updateOne(
      { ...open, 'answers.questionId': questionId },
      { $set: { 'answers.$.selectedOptionId': selectedOptionId } },
    );
    if (replaced.matchedCount > 0) return { answer: input, attempt };

    const pushed = await Attempt.updateOne(
      { ...open, 'answers.questionId': trusted({ $ne: questionId }) },
      { $push: { answers: { questionId, selectedOptionId } } },
    );
    if (pushed.matchedCount > 0) return { answer: input, attempt };

    // Neither matched: the attempt closed, or a concurrent save for the same question raced us.
    const fresh = await Attempt.findById(attempt._id);
    if (!fresh || fresh.status !== 'in_progress' || pastGrace(fresh, now)) break;
  }
  throw AppError.conflict('This attempt is closed, so answers can no longer be saved');
}

/**
 * Submit. Within the deadline plus grace it merges the optional final answers and scores on the
 * server. Past that it does not fail: it ignores the late payload and finalizes on the saved
 * answers with autoSubmitted = true. Only one of two simultaneous submits wins (the other: 409).
 */
export async function submitAttempt(
  studentId: string,
  attemptId: string,
  payload: SubmitInput,
  now = new Date(),
): Promise<AttemptDoc> {
  const attempt = await requireOwnAttempt(studentId, attemptId);
  if (attempt.status === 'submitted') throw AppError.conflict('This attempt is already submitted');

  const test = await Test.findById(attempt.test);
  if (!test) throw AppError.notFound('Test not found');
  const questions = toScoringQuestions(test.questions);

  const late = pastGrace(attempt, now);
  let merge: ((saved: ScoringAnswer[]) => ScoringAnswer[]) | undefined;

  if (!late && payload?.answers && payload.answers.length > 0) {
    const answers = payload.answers;
    const seen = new Set(answers.map((a) => a.questionId));
    if (seen.size !== answers.length) {
      throw AppError.validation('The answers list contains the same question more than once');
    }
    validateAgainstTest(test, answers);
    merge = (saved) => mergeAnswers(saved, answers);
  }

  const submitted = await finalizeAttempt(attempt._id, questions, {
    autoSubmitted: late,
    ...(merge ? { merge } : {}),
  });
  if (!submitted) throw AppError.conflict('This attempt is already submitted');
  return submitted;
}
