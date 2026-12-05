import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Attempt } from '../src/modules/attempts/attempt.model.js';
import { Course } from '../src/modules/courses/course.model.js';
import { Test } from '../src/modules/tests/test.model.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let student: Agent;
let studentId: string;
let courseId: string;

beforeEach(async () => {
  await clearCollections();
  await createUser('admin', 'admin@example.com');
  studentId = (await createUser('student', 'student@example.com')).id as string;
  admin = await loginAgent(app, 'admin@example.com');
  student = await loginAgent(app, 'student@example.com');
  const res = await admin.post('/api/courses').send({ title: 'Course', description: 'About' });
  courseId = res.body.data.id as string;
});

const question = (over: Record<string, unknown> = {}) => ({
  text: 'What is 2 + 2?',
  options: [{ text: '3' }, { text: '4' }, { text: '5' }],
  correctOptionIndex: 1,
  ...over,
});

async function makeTest(title = 'Quiz 1', durationMinutes = 30): Promise<string> {
  const res = await admin.post(`/api/courses/${courseId}/tests`).send({ title, durationMinutes });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

async function addQuestion(testId: string, over: Record<string, unknown> = {}) {
  const res = await admin.post(`/api/tests/${testId}/questions`).send(question(over));
  expect(res.status).toBe(201);
  return res.body.data as {
    id: string;
    options: { id: string; text: string }[];
    correctOptionId: string;
  };
}

/** Pretend a student has started the test. Step 7 adds the real start endpoint. */
async function startAttempt(testId: string) {
  const now = new Date();
  return Attempt.create({
    student: studentId,
    test: testId,
    startedAt: now,
    expiresAt: new Date(now.getTime() + 60_000),
  });
}

describe('role matrix', () => {
  const routes: [string, string][] = [
    ['post', `/api/courses/${NO_SUCH_ID}/tests`],
    ['get', `/api/courses/${NO_SUCH_ID}/tests`],
    ['get', `/api/tests/${NO_SUCH_ID}`],
    ['patch', `/api/tests/${NO_SUCH_ID}`],
    ['patch', `/api/tests/${NO_SUCH_ID}/active`],
    ['delete', `/api/tests/${NO_SUCH_ID}`],
    ['post', `/api/tests/${NO_SUCH_ID}/questions`],
    ['put', `/api/tests/${NO_SUCH_ID}/questions/${NO_SUCH_ID}`],
    ['delete', `/api/tests/${NO_SUCH_ID}/questions/${NO_SUCH_ID}`],
  ];
  type Caller = Record<string, (p: string) => request.Test>;

  it.each(routes)('anonymous gets 401 on %s %s', async (method, path) => {
    expect((await (request(app) as unknown as Caller)[method]!(path).send({})).status).toBe(401);
  });

  it.each(routes)('a student gets 403 on %s %s', async (method, path) => {
    expect((await (student as unknown as Caller)[method]!(path).send({})).status).toBe(403);
  });
});

describe('create and read', () => {
  it('creates an inactive test with no questions', async () => {
    const res = await admin
      .post(`/api/courses/${courseId}/tests`)
      .send({ title: '  Quiz 1 ', durationMinutes: 45 });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      courseId,
      title: 'Quiz 1',
      durationMinutes: 45,
      isActive: false,
      questionCount: 0,
      questions: [],
    });
  });

  it.each([
    ['duration 0', { durationMinutes: 0 }],
    ['duration 181', { durationMinutes: 181 }],
    ['fractional duration', { durationMinutes: 1.5 }],
    ['string duration', { durationMinutes: '30' }],
    ['missing title', { title: undefined }],
    ['blank title', { title: '  ' }],
    ['isActive in body', { isActive: true }],
    ['questions in body', { questions: [] }],
    ['course in body', { course: NO_SUCH_ID }],
  ])('rejects %s with 400', async (_label, over) => {
    const res = await admin
      .post(`/api/courses/${courseId}/tests`)
      .send({ title: 'T', durationMinutes: 30, ...over });
    expect(res.status).toBe(400);
    expect(await Test.countDocuments()).toBe(0);
  });

  it('accepts the duration boundaries 1 and 180', async () => {
    await makeTest('Short', 1);
    await makeTest('Long', 180);
    expect(await Test.countDocuments()).toBe(2);
  });

  it('a title is unique within a course (any case) but can repeat across courses', async () => {
    await makeTest('Quiz');
    const dup = await admin
      .post(`/api/courses/${courseId}/tests`)
      .send({ title: ' QUIZ ', durationMinutes: 5 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');

    const other = await admin.post('/api/courses').send({ title: 'Other', description: 'x' });
    const ok = await admin
      .post(`/api/courses/${other.body.data.id}/tests`)
      .send({ title: 'Quiz', durationMinutes: 5 });
    expect(ok.status).toBe(201);
  });

  it('unknown course is 404, bad id is 400', async () => {
    const body = { title: 'T', durationMinutes: 5 };
    expect((await admin.post(`/api/courses/${NO_SUCH_ID}/tests`).send(body)).status).toBe(404);
    expect((await admin.post('/api/courses/zzz/tests').send(body)).status).toBe(400);
  });

  it('works for a disabled course (admins manage it)', async () => {
    await admin.patch(`/api/courses/${courseId}/status`).send({ status: 'disabled' });
    await makeTest();
  });

  it('lists a course’s tests with question counts, paginated, newest first', async () => {
    const first = await makeTest('First');
    await makeTest('Second');
    await addQuestion(first);
    const res = await admin.get(`/api/courses/${courseId}/tests`);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 });
    expect(res.body.data.map((t: { title: string }) => t.title)).toEqual(['Second', 'First']);
    expect(res.body.data[1].questionCount).toBe(1);
    expect(res.body.data[0]).not.toHaveProperty('questions');
    const page2 = await admin.get(`/api/courses/${courseId}/tests?limit=1&page=2`);
    expect(page2.body.data.map((t: { title: string }) => t.title)).toEqual(['First']);
  });

  it('the detail includes questions with the correct option id (admin only)', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId);
    const res = await admin.get(`/api/tests/${testId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.questions).toEqual([q]);
    expect(q.correctOptionId).toBe(q.options[1]!.id);
  });

  it('detail: unknown 404, bad id 400', async () => {
    expect((await admin.get(`/api/tests/${NO_SUCH_ID}`)).status).toBe(404);
    expect((await admin.get('/api/tests/zzz')).status).toBe(400);
  });
});

describe('update', () => {
  it('updates title and duration, keeps the rest', async () => {
    const testId = await makeTest('Old', 10);
    const res = await admin
      .patch(`/api/tests/${testId}`)
      .send({ title: 'New', durationMinutes: 90 });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'New', durationMinutes: 90, isActive: false });
  });

  it('renaming onto a sibling’s title is 409; keeping its own title is fine', async () => {
    await makeTest('Alpha');
    const b = await makeTest('Beta');
    expect((await admin.patch(`/api/tests/${b}`).send({ title: 'alpha' })).status).toBe(409);
    expect((await admin.patch(`/api/tests/${b}`).send({ title: 'BETA' })).status).toBe(200);
  });

  it('rejects an empty body, isActive / questions / course, and a bad duration', async () => {
    const testId = await makeTest();
    for (const bad of [
      {},
      { isActive: true },
      { questions: [] },
      { course: courseId },
      { durationMinutes: 0 },
    ]) {
      expect((await admin.patch(`/api/tests/${testId}`).send(bad)).status).toBe(400);
    }
  });

  it('404 for an unknown test', async () => {
    expect((await admin.patch(`/api/tests/${NO_SUCH_ID}`).send({ title: 'x' })).status).toBe(404);
  });
});

describe('questions', () => {
  it('adds a question; option ids are generated and the correct one is picked by index', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId, { correctOptionIndex: 2 });
    expect(q.options.map((o) => o.text)).toEqual(['3', '4', '5']);
    expect(new Set(q.options.map((o) => o.id)).size).toBe(3);
    expect(q.correctOptionId).toBe(q.options[2]!.id);
    expect((await admin.get(`/api/tests/${testId}`)).body.data.questionCount).toBe(1);
  });

  it('accepts 2 and 6 options', async () => {
    const testId = await makeTest();
    await addQuestion(testId, { options: [{ text: 'a' }, { text: 'b' }], correctOptionIndex: 0 });
    await addQuestion(testId, {
      options: ['a', 'b', 'c', 'd', 'e', 'f'].map((text) => ({ text })),
      correctOptionIndex: 5,
    });
  });

  it.each([
    ['1 option', { options: [{ text: 'a' }], correctOptionIndex: 0 }],
    [
      '7 options',
      { options: 'abcdefg'.split('').map((text) => ({ text })), correctOptionIndex: 0 },
    ],
    ['index out of range', { correctOptionIndex: 3 }],
    ['negative index', { correctOptionIndex: -1 }],
    ['fractional index', { correctOptionIndex: 0.5 }],
    ['missing index', { correctOptionIndex: undefined }],
    ['blank question text', { text: ' ' }],
    ['blank option text', { options: [{ text: 'a' }, { text: ' ' }] }],
    ['client-supplied correctOptionId', { correctOptionId: NO_SUCH_ID }],
    ['option with an id', { options: [{ text: 'a', _id: NO_SUCH_ID }, { text: 'b' }] }],
    ['unknown key', { points: 5 }],
  ])('rejects %s with 400', async (_label, over) => {
    const testId = await makeTest();
    const res = await admin.post(`/api/tests/${testId}/questions`).send(question(over));
    expect(res.status).toBe(400);
    expect((await admin.get(`/api/tests/${testId}`)).body.data.questionCount).toBe(0);
  });

  it('add: unknown test 404, bad id 400', async () => {
    expect((await admin.post(`/api/tests/${NO_SUCH_ID}/questions`).send(question())).status).toBe(
      404,
    );
    expect((await admin.post('/api/tests/zzz/questions').send(question())).status).toBe(400);
  });

  it('replaces a question: same id, new text/options, correct option follows the index', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId);
    const res = await admin.put(`/api/tests/${testId}/questions/${q.id}`).send(
      question({
        text: 'Capital of France?',
        options: [{ text: 'Paris' }, { text: 'Rome' }],
        correctOptionIndex: 0,
      }),
    );
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(q.id);
    expect(res.body.data.text).toBe('Capital of France?');
    expect(res.body.data.correctOptionId).toBe(res.body.data.options[0].id);
    const detail = await admin.get(`/api/tests/${testId}`);
    expect(detail.body.data.questions).toHaveLength(1);
    expect(detail.body.data.questions[0].text).toBe('Capital of France?');
  });

  it('replace: invalid body 400, unknown question 404, unknown test 404, bad ids 400', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId);
    expect((await admin.put(`/api/tests/${testId}/questions/${q.id}`).send({})).status).toBe(400);
    expect(
      (await admin.put(`/api/tests/${testId}/questions/${NO_SUCH_ID}`).send(question())).status,
    ).toBe(404);
    expect(
      (await admin.put(`/api/tests/${NO_SUCH_ID}/questions/${q.id}`).send(question())).status,
    ).toBe(404);
    expect((await admin.put(`/api/tests/${testId}/questions/zzz`).send(question())).status).toBe(
      400,
    );
  });

  it('deletes a question and leaves the others', async () => {
    const testId = await makeTest();
    const a = await addQuestion(testId, { text: 'A' });
    await addQuestion(testId, { text: 'B' });
    expect((await admin.delete(`/api/tests/${testId}/questions/${a.id}`)).status).toBe(204);
    const detail = await admin.get(`/api/tests/${testId}`);
    expect(detail.body.data.questions.map((q: { text: string }) => q.text)).toEqual(['B']);
  });

  it('delete: unknown question 404, bad id 400', async () => {
    const testId = await makeTest();
    expect((await admin.delete(`/api/tests/${testId}/questions/${NO_SUCH_ID}`)).status).toBe(404);
    expect((await admin.delete(`/api/tests/${testId}/questions/zzz`)).status).toBe(400);
  });

  it('two questions added at once are both kept', async () => {
    const testId = await makeTest();
    const results = await Promise.all([
      admin.post(`/api/tests/${testId}/questions`).send(question({ text: 'One' })),
      admin.post(`/api/tests/${testId}/questions`).send(question({ text: 'Two' })),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect((await admin.get(`/api/tests/${testId}`)).body.data.questionCount).toBe(2);
  });
});

describe('activation rule', () => {
  it('cannot activate a test with 0 questions (409); it stays inactive', async () => {
    const testId = await makeTest();
    const res = await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect((await admin.get(`/api/tests/${testId}`)).body.data.isActive).toBe(false);
  });

  it('activates once it has a question, and can be deactivated again', async () => {
    const testId = await makeTest();
    await addQuestion(testId);
    const on = await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
    expect(on.status).toBe(200);
    expect(on.body.data.isActive).toBe(true);
    const off = await admin.patch(`/api/tests/${testId}/active`).send({ isActive: false });
    expect(off.body.data.isActive).toBe(false);
  });

  it('deactivating an inactive empty test is fine', async () => {
    const testId = await makeTest();
    expect(
      (await admin.patch(`/api/tests/${testId}/active`).send({ isActive: false })).status,
    ).toBe(200);
  });

  it('cannot delete the last question of an active test (409), but can once it is inactive', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId);
    await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
    const blocked = await admin.delete(`/api/tests/${testId}/questions/${q.id}`);
    expect(blocked.status).toBe(409);
    expect((await admin.get(`/api/tests/${testId}`)).body.data.questionCount).toBe(1);

    const q2 = await addQuestion(testId, { text: 'Second' });
    expect((await admin.delete(`/api/tests/${testId}/questions/${q2.id}`)).status).toBe(204);

    await admin.patch(`/api/tests/${testId}/active`).send({ isActive: false });
    expect((await admin.delete(`/api/tests/${testId}/questions/${q.id}`)).status).toBe(204);
  });

  it('rejects a non-boolean or extra field, unknown test 404', async () => {
    const testId = await makeTest();
    for (const bad of [{}, { isActive: 'true' }, { isActive: true, title: 'x' }]) {
      expect((await admin.patch(`/api/tests/${testId}/active`).send(bad)).status).toBe(400);
    }
    expect(
      (await admin.patch(`/api/tests/${NO_SUCH_ID}/active`).send({ isActive: true })).status,
    ).toBe(404);
  });
});

describe('question lock once an attempt exists', () => {
  it('add, replace and delete all give 409 and change nothing', async () => {
    const testId = await makeTest();
    const q = await addQuestion(testId);
    await startAttempt(testId);

    const add = await admin.post(`/api/tests/${testId}/questions`).send(question({ text: 'Late' }));
    const put = await admin
      .put(`/api/tests/${testId}/questions/${q.id}`)
      .send(question({ text: 'Changed' }));
    const del = await admin.delete(`/api/tests/${testId}/questions/${q.id}`);
    for (const res of [add, put, del]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    }
    const detail = await admin.get(`/api/tests/${testId}`);
    expect(detail.body.data.questions).toEqual([q]);
  });

  it('title and duration can still be edited, and the test can still be deactivated', async () => {
    const testId = await makeTest();
    await addQuestion(testId);
    await admin.patch(`/api/tests/${testId}/active`).send({ isActive: true });
    await startAttempt(testId);
    expect((await admin.patch(`/api/tests/${testId}`).send({ title: 'Renamed' })).status).toBe(200);
    expect(
      (await admin.patch(`/api/tests/${testId}/active`).send({ isActive: false })).status,
    ).toBe(200);
  });

  it('an attempt on another test does not lock this one', async () => {
    const a = await makeTest('A');
    const b = await makeTest('B');
    await startAttempt(a);
    await addQuestion(b);
  });
});

describe('delete', () => {
  it('deletes a test with no attempts, along with its questions', async () => {
    const testId = await makeTest();
    await addQuestion(testId);
    expect((await admin.delete(`/api/tests/${testId}`)).status).toBe(204);
    expect((await admin.get(`/api/tests/${testId}`)).status).toBe(404);
    expect((await admin.delete(`/api/tests/${testId}`)).status).toBe(404);
  });

  it('409 when attempts exist; the test survives', async () => {
    const testId = await makeTest();
    await addQuestion(testId);
    await startAttempt(testId);
    const res = await admin.delete(`/api/tests/${testId}`);
    expect(res.status).toBe(409);
    expect(await Test.countDocuments({ _id: testId })).toBe(1);
  });

  it('400 for a bad id', async () => {
    expect((await admin.delete('/api/tests/zzz')).status).toBe(400);
  });
});

describe('course delete guard now counts tests', () => {
  it('a course with a test (and no enrollments) gives 409 "disable it instead"', async () => {
    await makeTest();
    const res = await admin.delete(`/api/courses/${courseId}`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/disable it instead/i);
    expect(await Course.countDocuments({ _id: courseId })).toBe(1);
  });

  it('once the test is deleted the course can be deleted', async () => {
    const testId = await makeTest();
    await admin.delete(`/api/tests/${testId}`);
    expect((await admin.delete(`/api/courses/${courseId}`)).status).toBe(204);
  });
});
