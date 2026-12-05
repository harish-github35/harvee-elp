import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Attempt } from '../src/modules/attempts/attempt.model.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';
import { enroll, makeActiveTest, type Fixture } from './helpers/fixtures.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let ann: Agent;
let bob: Agent;
let fx: Fixture;

beforeEach(async () => {
  await clearCollections();
  await createUser('admin', 'admin@example.com');
  await createUser('student', 'ann@example.com');
  await createUser('student', 'bob@example.com');
  admin = await loginAgent(app, 'admin@example.com');
  ann = await loginAgent(app, 'ann@example.com');
  bob = await loginAgent(app, 'bob@example.com');
  fx = await makeActiveTest(admin);
});

const start = (agent: Agent, testId = fx.testId) => agent.post(`/api/tests/${testId}/start`).send();

async function begin(agent: Agent) {
  await enroll(agent, fx.courseId);
  const res = await start(agent);
  expect(res.status).toBe(200);
  return res.body.data as { attempt: { id: string; expiresAt: string; startedAt: string } };
}

const answer = (agent: Agent, attemptId: string, qIndex: number, correct: boolean) =>
  agent.put(`/api/attempts/${attemptId}/answers`).send({
    questionId: fx.questions[qIndex]!.id,
    selectedOptionId: correct
      ? fx.questions[qIndex]!.correctOptionId
      : fx.questions[qIndex]!.wrongOptionId,
  });

/** Move the deadline to `secondsAgo` seconds in the past. */
const expireAttempt = (attemptId: string, secondsAgo: number) =>
  Attempt.updateOne({ _id: attemptId }, { expiresAt: new Date(Date.now() - secondsAgo * 1000) });

async function makeSecondTest(): Promise<string> {
  const t = await admin
    .post(`/api/courses/${fx.courseId}/tests`)
    .send({ title: 'Second', durationMinutes: 10 });
  const id = t.body.data.id as string;
  await admin.post(`/api/tests/${id}/questions`).send({
    text: 'Only question',
    options: [{ text: 'a' }, { text: 'b' }],
    correctOptionIndex: 0,
  });
  await admin.patch(`/api/tests/${id}/active`).send({ isActive: true });
  return id;
}

describe('role matrix', () => {
  it('anonymous 401, admin 403 on every student route', async () => {
    const routes: [string, string][] = [
      ['get', '/api/tests'],
      ['post', `/api/tests/${NO_SUCH_ID}/start`],
      ['put', `/api/attempts/${NO_SUCH_ID}/answers`],
      ['post', `/api/attempts/${NO_SUCH_ID}/submit`],
    ];
    type Caller = Record<string, (p: string) => request.Test>;
    for (const [method, path] of routes) {
      expect((await (request(app) as unknown as Caller)[method]!(path).send({})).status).toBe(401);
      expect((await (admin as unknown as Caller)[method]!(path).send({})).status).toBe(403);
    }
  });
});

describe('student test list', () => {
  it('shows only active tests in enrolled, enabled courses, tagged by progress', async () => {
    const other = await makeActiveTest(admin, { courseTitle: 'Other', testTitle: 'Other quiz' });
    await enroll(ann, fx.courseId); // enrolled in fx only

    const draft = await admin
      .post(`/api/courses/${fx.courseId}/tests`)
      .send({ title: 'Draft', durationMinutes: 5 });
    expect(draft.status).toBe(201); // inactive: must not be listed
    await makeSecondTest();

    const list = await ann.get('/api/tests');
    expect(list.status).toBe(200);
    const titles = list.body.data.map((t: { title: string }) => t.title).sort();
    expect(titles).toEqual(['Quiz', 'Second']);
    expect(list.body.data.every((t: { status: string }) => t.status === 'not_started')).toBe(true);
    const quizRow = list.body.data.find((t: { title: string }) => t.title === 'Quiz');
    expect(quizRow).toMatchObject({
      courseId: fx.courseId,
      courseTitle: 'Course',
      questionCount: 3,
    });
    expect(list.body.meta.total).toBe(2);
    expect(JSON.stringify(list.body)).not.toContain(other.testId);

    const a = await start(ann);
    const afterStart = await ann.get('/api/tests');
    const quiz = afterStart.body.data.find((t: { title: string }) => t.title === 'Quiz');
    expect(quiz).toMatchObject({ status: 'in_progress', attemptId: a.body.data.attempt.id });

    await ann.post(`/api/attempts/${a.body.data.attempt.id}/submit`).send();
    const afterSubmit = await ann.get('/api/tests');
    const byTitle = (t: string) =>
      afterSubmit.body.data.find((x: { title: string }) => x.title === t);
    expect(byTitle('Quiz').status).toBe('submitted');
    expect(byTitle('Second').status).toBe('not_started');
  });

  it('hides tests of a disabled course, and shows them again when re-enabled', async () => {
    await enroll(ann, fx.courseId);
    await admin.patch(`/api/courses/${fx.courseId}/status`).send({ status: 'disabled' });
    expect((await ann.get('/api/tests')).body.data).toEqual([]);
    await admin.patch(`/api/courses/${fx.courseId}/status`).send({ status: 'enabled' });
    expect((await ann.get('/api/tests')).body.data).toHaveLength(1);
  });

  it('is empty when not enrolled, and only shows my own status', async () => {
    expect((await ann.get('/api/tests')).body.data).toEqual([]);
    await enroll(ann, fx.courseId);
    await enroll(bob, fx.courseId);
    await start(ann);
    expect((await bob.get('/api/tests')).body.data[0].status).toBe('not_started');
  });

  it('paginates and rejects a bad query', async () => {
    await enroll(ann, fx.courseId);
    await makeSecondTest();
    const p1 = await ann.get('/api/tests?limit=1&page=1');
    const p2 = await ann.get('/api/tests?limit=1&page=2');
    expect(p1.body.data).toHaveLength(1);
    expect(p2.body.data).toHaveLength(1);
    expect(p1.body.data[0].id).not.toBe(p2.body.data[0].id);
    expect(p1.body.meta.total).toBe(2);
    expect((await ann.get('/api/tests?page=0')).status).toBe(400);
    expect((await ann.get('/api/tests?evil=1')).status).toBe(400);
  });
});

describe('POST /api/tests/:id/start', () => {
  it('is refused when not enrolled (403), the course is disabled, the test is inactive or unknown', async () => {
    expect((await start(ann)).status).toBe(403);

    await enroll(ann, fx.courseId);
    await admin.patch(`/api/tests/${fx.testId}/active`).send({ isActive: false });
    expect((await start(ann)).status).toBe(404);
    await admin.patch(`/api/tests/${fx.testId}/active`).send({ isActive: true });

    await admin.patch(`/api/courses/${fx.courseId}/status`).send({ status: 'disabled' });
    expect((await start(ann)).status).toBe(404);

    expect((await start(ann, NO_SUCH_ID)).status).toBe(404);
    expect((await start(ann, 'zzz')).status).toBe(400);
    expect(await Attempt.countDocuments()).toBe(0);
  });

  it('creates the attempt with expiresAt = startedAt + duration, and returns serverNow', async () => {
    await enroll(ann, fx.courseId);
    const res = await start(ann);
    expect(res.status).toBe(200);
    const { attempt, test, questions, savedAnswers } = res.body.data;
    const span = new Date(attempt.expiresAt).getTime() - new Date(attempt.startedAt).getTime();
    expect(span).toBe(30 * 60_000);
    expect(Math.abs(new Date(attempt.serverNow).getTime() - Date.now())).toBeLessThan(5000);
    expect(attempt.status).toBe('in_progress');
    expect(test).toMatchObject({
      id: fx.testId,
      courseId: fx.courseId,
      title: 'Quiz',
      durationMinutes: 30,
    });
    expect(questions).toHaveLength(3);
    expect(questions[0].options).toHaveLength(3);
    expect(savedAnswers).toEqual([]);
  });

  it('resumes the same attempt on a repeat call, with the saved answers and the same deadline', async () => {
    const first = await begin(ann);
    await answer(ann, first.attempt.id, 0, true);
    const again = await start(ann);
    expect(again.status).toBe(200);
    expect(again.body.data.attempt.id).toBe(first.attempt.id);
    expect(again.body.data.attempt.expiresAt).toBe(first.attempt.expiresAt);
    expect(again.body.data.savedAnswers).toEqual([
      { questionId: fx.questions[0]!.id, selectedOptionId: fx.questions[0]!.correctOptionId },
    ]);
    expect(await Attempt.countDocuments()).toBe(1);
  });

  it('two starts at once leave one attempt', async () => {
    await enroll(ann, fx.courseId);
    const [a, b] = await Promise.all([start(ann), start(ann)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.data.attempt.id).toBe(b.body.data.attempt.id);
    expect(await Attempt.countDocuments()).toBe(1);
  });

  it('gives each student their own attempt', async () => {
    const a = await begin(ann);
    const b = await begin(bob);
    expect(a.attempt.id).not.toBe(b.attempt.id);
  });

  it('has no retakes: starting again after submitting is 409', async () => {
    const a = await begin(ann);
    await ann.post(`/api/attempts/${a.attempt.id}/submit`).send();
    const res = await start(ann);
    expect(res.status).toBe(409);
    expect(await Attempt.countDocuments()).toBe(1);
  });
});

describe('PUT /api/attempts/:id/answers (autosave)', () => {
  it('saves an answer, and a changed answer replaces it', async () => {
    const a = await begin(ann);
    const saved = await answer(ann, a.attempt.id, 0, false);
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({
      questionId: fx.questions[0]!.id,
      selectedOptionId: fx.questions[0]!.wrongOptionId,
      expiresAt: a.attempt.expiresAt,
    });
    await answer(ann, a.attempt.id, 0, true);
    await answer(ann, a.attempt.id, 1, false);
    const row = await Attempt.findById(a.attempt.id);
    expect(row?.answers).toHaveLength(2);
    const first = row?.answers.find((x) => x.questionId.toString() === fx.questions[0]!.id);
    expect(first?.selectedOptionId.toString()).toBe(fx.questions[0]!.correctOptionId);
  });

  it('rejects ids that are not in this test, or an option from another question', async () => {
    const a = await begin(ann);
    const url = `/api/attempts/${a.attempt.id}/answers`;
    const q0 = fx.questions[0]!;
    const q1 = fx.questions[1]!;
    for (const body of [
      { questionId: NO_SUCH_ID, selectedOptionId: q0.options[0]!.id },
      { questionId: q0.id, selectedOptionId: NO_SUCH_ID },
      { questionId: q0.id, selectedOptionId: q1.options[0]!.id },
      { questionId: 'zzz', selectedOptionId: q0.options[0]!.id },
      { questionId: q0.id },
      { questionId: q0.id, selectedOptionId: q0.options[0]!.id, extra: 1 },
    ]) {
      expect((await ann.put(url).send(body)).status).toBe(400);
    }
    expect((await Attempt.findById(a.attempt.id))?.answers).toHaveLength(0);
  });

  it('is 404 on someone else’s attempt or an unknown one, 400 on a bad id', async () => {
    const a = await begin(ann);
    await enroll(bob, fx.courseId);
    expect((await answer(bob, a.attempt.id, 0, true)).status).toBe(404);
    const unknown = await ann
      .put(`/api/attempts/${NO_SUCH_ID}/answers`)
      .send({ questionId: NO_SUCH_ID, selectedOptionId: NO_SUCH_ID });
    expect(unknown.status).toBe(404);
    expect((await ann.put('/api/attempts/zzz/answers').send({})).status).toBe(400);
  });

  it('is allowed inside the 30s grace after the deadline, and 409 beyond it', async () => {
    const a = await begin(ann);
    await expireAttempt(a.attempt.id, 10);
    expect((await answer(ann, a.attempt.id, 0, true)).status).toBe(200);

    await expireAttempt(a.attempt.id, 31);
    const late = await answer(ann, a.attempt.id, 1, true);
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('CONFLICT');
    expect((await Attempt.findById(a.attempt.id))?.answers).toHaveLength(1);
  });

  it('is 409 once the attempt is submitted', async () => {
    const a = await begin(ann);
    await ann.post(`/api/attempts/${a.attempt.id}/submit`).send();
    expect((await answer(ann, a.attempt.id, 0, true)).status).toBe(409);
  });

  it('keeps concurrent answers to different questions, and one row for the same question', async () => {
    const a = await begin(ann);
    await Promise.all([
      answer(ann, a.attempt.id, 0, true),
      answer(ann, a.attempt.id, 1, true),
      answer(ann, a.attempt.id, 2, true),
    ]);
    expect((await Attempt.findById(a.attempt.id))?.answers).toHaveLength(3);

    const b = await begin(bob);
    await Promise.all([
      answer(bob, b.attempt.id, 0, true),
      answer(bob, b.attempt.id, 0, false),
      answer(bob, b.attempt.id, 0, true),
    ]);
    expect((await Attempt.findById(b.attempt.id))?.answers).toHaveLength(1);
  });
});

describe('POST /api/attempts/:id/submit', () => {
  it('scores on the server from the saved answers', async () => {
    const a = await begin(ann);
    await answer(ann, a.attempt.id, 0, true);
    await answer(ann, a.attempt.id, 1, true);
    await answer(ann, a.attempt.id, 2, false);
    const res = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send();
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      attemptId: a.attempt.id,
      status: 'submitted',
      autoSubmitted: false,
      score: 2,
      total: 3,
      percentage: 66.67,
    });
    const row = await Attempt.findById(a.attempt.id);
    expect(row).toMatchObject({ status: 'submitted', score: 2, total: 3, percentage: 66.67 });
  });

  it('merges a final answers payload over the saved ones', async () => {
    const a = await begin(ann);
    await answer(ann, a.attempt.id, 0, false);
    const res = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send({
      answers: [
        { questionId: fx.questions[0]!.id, selectedOptionId: fx.questions[0]!.correctOptionId },
        { questionId: fx.questions[2]!.id, selectedOptionId: fx.questions[2]!.correctOptionId },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ score: 2, total: 3, autoSubmitted: false });
  });

  it('counts unanswered questions as wrong (0 of 3 with nothing saved)', async () => {
    const a = await begin(ann);
    const res = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send({});
    expect(res.body.data).toMatchObject({ score: 0, total: 3, percentage: 0 });
  });

  it('a second submit is 409 and does not change the result', async () => {
    const a = await begin(ann);
    await answer(ann, a.attempt.id, 0, true);
    await ann.post(`/api/attempts/${a.attempt.id}/submit`).send();
    const again = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send({
      answers: fx.questions.map((q) => ({ questionId: q.id, selectedOptionId: q.correctOptionId })),
    });
    expect(again.status).toBe(409);
    expect((await Attempt.findById(a.attempt.id))?.score).toBe(1);
  });

  it('two submits at once: one 200, one 409', async () => {
    const a = await begin(ann);
    await answer(ann, a.attempt.id, 0, true);
    const results = await Promise.all([
      ann.post(`/api/attempts/${a.attempt.id}/submit`).send(),
      ann.post(`/api/attempts/${a.attempt.id}/submit`).send(),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('a submit racing with autosaves ends consistent: the stored score matches the stored answers', async () => {
    const a = await begin(ann);
    await Promise.all([
      answer(ann, a.attempt.id, 0, true),
      answer(ann, a.attempt.id, 1, true),
      ann.post(`/api/attempts/${a.attempt.id}/submit`).send(),
    ]);
    const row = await Attempt.findById(a.attempt.id);
    expect(row?.status).toBe('submitted');
    expect(row?.score).toBe(row?.answers.length);
  });

  it('inside the grace the payload still counts and autoSubmitted is false', async () => {
    const a = await begin(ann);
    await expireAttempt(a.attempt.id, 10);
    const res = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send({
      answers: [
        { questionId: fx.questions[0]!.id, selectedOptionId: fx.questions[0]!.correctOptionId },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ autoSubmitted: false, score: 1 });
  });

  it('after the deadline + grace it does not fail: it ignores the payload and auto-submits (200)', async () => {
    const a = await begin(ann);
    await answer(ann, a.attempt.id, 0, true); // saved before the deadline
    await expireAttempt(a.attempt.id, 31);
    const res = await ann.post(`/api/attempts/${a.attempt.id}/submit`).send({
      // a late payload that would score 3 if it were honoured
      answers: fx.questions.map((q) => ({ questionId: q.id, selectedOptionId: q.correctOptionId })),
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ autoSubmitted: true, score: 1, total: 3 });
    expect((await Attempt.findById(a.attempt.id))?.answers).toHaveLength(1);
  });

  it('a late submit ignores even an unknown-id payload, but still validates its shape', async () => {
    const a = await begin(ann);
    await expireAttempt(a.attempt.id, 31);
    const ghost = await ann
      .post(`/api/attempts/${a.attempt.id}/submit`)
      .send({ answers: [{ questionId: NO_SUCH_ID, selectedOptionId: NO_SUCH_ID }] });
    expect(ghost.status).toBe(200);
    expect(ghost.body.data.autoSubmitted).toBe(true);

    const b = await begin(bob);
    const bad = await bob.post(`/api/attempts/${b.attempt.id}/submit`).send({ answers: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('rejects unknown ids and duplicate questions with 400, leaving the attempt in progress', async () => {
    const a = await begin(ann);
    const url = `/api/attempts/${a.attempt.id}/submit`;
    const q0 = fx.questions[0]!;
    for (const answers of [
      [{ questionId: NO_SUCH_ID, selectedOptionId: q0.options[0]!.id }],
      [{ questionId: q0.id, selectedOptionId: NO_SUCH_ID }],
      [
        { questionId: q0.id, selectedOptionId: q0.options[0]!.id },
        { questionId: q0.id, selectedOptionId: q0.options[1]!.id },
      ],
    ]) {
      expect((await ann.post(url).send({ answers })).status).toBe(400);
    }
    expect((await ann.post(url).send({ unknown: 1 })).status).toBe(400);
    expect((await Attempt.findById(a.attempt.id))?.status).toBe('in_progress');
  });

  it('is 404 on someone else’s attempt, an unknown one, and 400 on a bad id', async () => {
    const a = await begin(ann);
    await enroll(bob, fx.courseId);
    expect((await bob.post(`/api/attempts/${a.attempt.id}/submit`).send()).status).toBe(404);
    expect((await ann.post(`/api/attempts/${NO_SUCH_ID}/submit`).send()).status).toBe(404);
    expect((await ann.post('/api/attempts/zzz/submit').send()).status).toBe(400);
    expect((await Attempt.findById(a.attempt.id))?.status).toBe('in_progress');
  });
});

describe('leak guard: no student response before submission contains a correct answer', () => {
  it('start, resume, autosave and the test list never expose correctOptionId', async () => {
    await enroll(ann, fx.courseId);
    const bodies: string[] = [];
    const record = (res: request.Response) => {
      expect(res.status).toBeLessThan(400);
      bodies.push(JSON.stringify(res.body));
    };

    record(await ann.get('/api/tests'));
    const first = await start(ann);
    record(first);
    const attemptId = first.body.data.attempt.id as string;
    record(await answer(ann, attemptId, 0, true));
    record(await start(ann)); // resume
    record(await ann.get('/api/tests'));

    for (const body of bodies) {
      expect(body).not.toMatch(/correct/i);
    }
    // every question has exactly id/text/options, every option exactly id/text
    for (const q of first.body.data.questions) {
      expect(Object.keys(q).sort()).toEqual(['id', 'options', 'text']);
      for (const o of q.options) expect(Object.keys(o).sort()).toEqual(['id', 'text']);
    }
  });

  it('error responses before submission do not leak either', async () => {
    const a = await begin(ann);
    const bad = await ann
      .put(`/api/attempts/${a.attempt.id}/answers`)
      .send({ questionId: fx.questions[0]!.id, selectedOptionId: NO_SUCH_ID });
    expect(JSON.stringify(bad.body)).not.toMatch(/correct/i);
    expect(JSON.stringify(bad.body)).not.toContain(fx.questions[0]!.correctOptionId);
  });

  it('the stored attempt keeps no correct-answer field either', async () => {
    const a = await begin(ann);
    const raw = await Attempt.findById(a.attempt.id).lean();
    expect(JSON.stringify(raw)).not.toMatch(/correct/i);
  });
});
