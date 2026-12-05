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

/** An enabled course with one active test of `questionCount` 3-option questions (option 1 is correct). */
export async function makeActiveTest(
  admin: Agent,
  opts: {
    courseTitle?: string;
    testTitle?: string;
    questionCount?: number;
    durationMinutes?: number;
  } = {},
): Promise<Fixture> {
  const {
    courseTitle = 'Course',
    testTitle = 'Quiz',
    questionCount = 3,
    durationMinutes = 30,
  } = opts;

  const course = await admin
    .post('/api/courses')
    .send({ title: courseTitle, description: 'About' });
  expect(course.status).toBe(201);
  const courseId = course.body.data.id as string;

  const test = await admin
    .post(`/api/courses/${courseId}/tests`)
    .send({ title: testTitle, durationMinutes });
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

  const active = await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
  expect(active.status).toBe(200);
  return { courseId, testId, questions };
}

export async function enroll(student: Agent, courseId: string): Promise<void> {
  const res = await student.post('/api/enrollments').send({ courseId });
  expect(res.status).toBe(201);
}
