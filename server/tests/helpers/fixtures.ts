import { expect } from 'vitest';
import type { loginAgent } from './auth.js';

type Agent = Awaited<ReturnType<typeof loginAgent>>;

export interface Q {
  id: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  /** An option id that is NOT the correct one. */
  wrongOptionId: string;
}

export interface Fixture {
  courseId: string;
  testId: string;
  questions: Q[];
}

/**
 * Adds a test with `questionCount` 3-option questions (option 1 is the correct one) to a course.
 * Active by default; pass `active: false` to leave it as a draft.
 */
export async function addTest(
  admin: Agent,
  courseId: string,
  opts: { title?: string; questionCount?: number; durationMinutes?: number; active?: boolean } = {},
): Promise<Fixture> {
  const { title = 'Quiz', questionCount = 3, durationMinutes = 30, active = true } = opts;

  const test = await admin.post(`/api/courses/${courseId}/tests`).send({ title, durationMinutes });
  expect(test.status).toBe(201);
  const testId = test.body.data.id as string;

  const questions: Q[] = [];
  for (let i = 0; i < questionCount; i++) {
    const res = await admin.post(`/api/tests/${testId}/questions`).send({
      text: `Question ${i + 1}`,
      options: [{ text: 'wrong A' }, { text: 'right' }, { text: 'wrong B' }],
      correctOptionIndex: 1,
    });
    expect(res.status).toBe(201);
    const q = res.body.data as {
      id: string;
      options: { id: string; text: string }[];
      correctOptionId: string;
    };
    questions.push({ ...q, wrongOptionId: q.options[0]!.id });
  }

  if (active) {
    const res = await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
    expect(res.status).toBe(200);
  }
  return { courseId, testId, questions };
}

export async function makeCourse(admin: Agent, title = 'Course'): Promise<string> {
  const course = await admin.post('/api/courses').send({ title, description: 'About' });
  expect(course.status).toBe(201);
  return course.body.data.id as string;
}

/** An enabled course with one active test of `questionCount` questions. */
export async function makeActiveTest(
  admin: Agent,
  opts: {
    courseTitle?: string;
    testTitle?: string;
    questionCount?: number;
    durationMinutes?: number;
  } = {},
): Promise<Fixture> {
  const courseId = await makeCourse(admin, opts.courseTitle ?? 'Course');
  return addTest(admin, courseId, {
    title: opts.testTitle ?? 'Quiz',
    questionCount: opts.questionCount ?? 3,
    durationMinutes: opts.durationMinutes ?? 30,
  });
}

export async function enroll(student: Agent, courseId: string): Promise<void> {
  const res = await student.post('/api/enrollments').send({ courseId });
  expect(res.status).toBe(201);
}

/**
 * The student starts the test, answers the first `correctCount` questions correctly and the rest
 * wrongly, then submits. Returns the attempt id.
 */
export async function takeTest(student: Agent, fx: Fixture, correctCount: number): Promise<string> {
  const started = await student.post(`/api/tests/${fx.testId}/start`).send();
  expect(started.status).toBe(200);
  const attemptId = started.body.data.attempt.id as string;

  const answers = fx.questions.map((q, i) => ({
    questionId: q.id,
    selectedOptionId: i < correctCount ? q.correctOptionId : q.wrongOptionId,
  }));
  const submitted = await student.post(`/api/attempts/${attemptId}/submit`).send({ answers });
  expect(submitted.status).toBe(200);
  return attemptId;
}
