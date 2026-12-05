import { trusted, Types } from 'mongoose';
import { AppError } from '../../lib/errors.js';
import { Attempt } from '../attempts/attempt.model.js';
import { Course } from '../courses/course.model.js';
import type {
  CreateTestInput,
  ListTestsQuery,
  QuestionInput,
  UpdateTestInput,
} from './test.dto.js';
import { Test, type IQuestion, type TestDoc } from './test.model.js';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

const DUPLICATE_TITLE = 'A test with this title already exists in this course';
const LOCKED = 'This test already has attempts, so its questions can no longer be changed';

async function requireTest(id: string): Promise<TestDoc> {
  const test = await Test.findById(id);
  if (!test) throw AppError.notFound('Test not found');
  return test;
}

async function assertQuestionsUnlocked(testId: string): Promise<void> {
  if (await Attempt.exists({ test: testId })) throw AppError.conflict(LOCKED);
}

/** Options get their ids here; the correct one is picked by its index in the request. */
function buildQuestion(input: QuestionInput, id = new Types.ObjectId()): IQuestion {
  const options = input.options.map((o) => ({ _id: new Types.ObjectId(), text: o.text }));
  return {
    _id: id,
    text: input.text,
    options,
    correctOptionId: options[input.correctOptionIndex]!._id,
  };
}

export async function courseHasTests(courseId: string): Promise<boolean> {
  return (await Test.exists({ course: courseId })) !== null;
}

export async function createTest(courseId: string, input: CreateTestInput): Promise<TestDoc> {
  if (!(await Course.exists({ _id: courseId }))) throw AppError.notFound('Course not found');
  try {
    return await Test.create({ course: courseId, ...input, isActive: false, questions: [] });
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict(DUPLICATE_TITLE);
    throw err;
  }
}

export async function listTests(
  courseId: string,
  query: ListTestsQuery,
): Promise<{ items: TestDoc[]; total: number }> {
  if (!(await Course.exists({ _id: courseId }))) throw AppError.notFound('Course not found');
  const [items, total] = await Promise.all([
    Test.find({ course: courseId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Test.countDocuments({ course: courseId }),
  ]);
  return { items, total };
}

export const getTest = requireTest;

export async function updateTest(id: string, input: UpdateTestInput): Promise<TestDoc> {
  const test = await requireTest(id);
  if (input.title !== undefined) test.title = input.title;
  if (input.durationMinutes !== undefined) test.durationMinutes = input.durationMinutes;
  try {
    return await test.save();
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict(DUPLICATE_TITLE);
    throw err;
  }
}

/** A test cannot be activated while it has no questions. Deactivating is always allowed. */
export async function setActive(id: string, isActive: boolean): Promise<TestDoc> {
  await requireTest(id);
  // The question check is part of the update filter, so it cannot race with a question delete.
  // trusted(): sanitizeFilter would otherwise neutralise these server-built operators.
  const filter = isActive ? { _id: id, 'questions.0': trusted({ $exists: true }) } : { _id: id };
  const updated = await Test.findOneAndUpdate(filter, { isActive }, { returnDocument: 'after' });
  if (!updated) throw AppError.conflict('Add at least one question before activating this test');
  return updated;
}

export async function deleteTest(id: string): Promise<void> {
  await requireTest(id);
  if (await Attempt.exists({ test: id })) {
    throw AppError.conflict('This test has attempts and cannot be deleted. Deactivate it instead.');
  }
  await Test.deleteOne({ _id: id });
}

export async function addQuestion(testId: string, input: QuestionInput): Promise<IQuestion> {
  await requireTest(testId);
  await assertQuestionsUnlocked(testId);
  const question = buildQuestion(input);
  const updated = await Test.findByIdAndUpdate(testId, { $push: { questions: question } });
  if (!updated) throw AppError.notFound('Test not found');
  return question;
}

export async function replaceQuestion(
  testId: string,
  questionId: string,
  input: QuestionInput,
): Promise<IQuestion> {
  const test = await requireTest(testId);
  if (!test.questions.some((q) => q._id.toString() === questionId)) {
    throw AppError.notFound('Question not found');
  }
  await assertQuestionsUnlocked(testId);
  const question = buildQuestion(input, new Types.ObjectId(questionId));
  const updated = await Test.findOneAndUpdate(
    { _id: testId, 'questions._id': questionId },
    { $set: { 'questions.$': question } },
  );
  if (!updated) throw AppError.notFound('Question not found');
  return question;
}

export async function removeQuestion(testId: string, questionId: string): Promise<void> {
  const test = await requireTest(testId);
  if (!test.questions.some((q) => q._id.toString() === questionId)) {
    throw AppError.notFound('Question not found');
  }
  await assertQuestionsUnlocked(testId);

  // An active test must keep at least one question, enforced inside the update filter.
  const filter = test.isActive
    ? { _id: testId, 'questions.1': trusted({ $exists: true }) }
    : { _id: testId };
  const updated = await Test.findOneAndUpdate(filter, {
    $pull: { questions: { _id: new Types.ObjectId(questionId) } },
  });
  if (!updated) {
    throw AppError.conflict('An active test needs at least one question. Deactivate it first.');
  }
}
