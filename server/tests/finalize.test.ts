import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Attempt } from '../src/modules/attempts/attempt.model.js';
import { finalizeExpired, GRACE_MS } from '../src/modules/attempts/finalize.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';
import { enroll, makeActiveTest, type Fixture } from './helpers/fixtures.js';

useTestDb();

const app = createApp();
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
  await enroll(ann, fx.courseId);
  await enroll(bob, fx.courseId);
});

async function startAttempt(agent: Agent): Promise<string> {
  const res = await agent.post(`/api/tests/${fx.testId}/start`).send();
  return res.body.data.attempt.id as string;
}

const saveAnswer = (agent: Agent, attemptId: string, i: number, correct: boolean) =>
  agent.put(`/api/attempts/${attemptId}/answers`).send({
    questionId: fx.questions[i]!.id,
    selectedOptionId: correct ? fx.questions[i]!.correctOptionId : fx.questions[i]!.wrongOptionId,
  });

const setExpiry = (id: string, msFromNow: number) =>
  Attempt.updateOne({ _id: id }, { expiresAt: new Date(Date.now() + msFromNow) });

describe('finalizeExpired', () => {
  it('scores the saved answers and marks the attempt submitted + autoSubmitted', async () => {
    const id = await startAttempt(ann);
    await saveAnswer(ann, id, 0, true);
    await saveAnswer(ann, id, 1, false);
    await setExpiry(id, -(GRACE_MS + 1000));

    expect(await finalizeExpired()).toBe(1);
    const row = await Attempt.findById(id);
    expect(row).toMatchObject({
      status: 'submitted',
      autoSubmitted: true,
      score: 1,
      total: 3,
      percentage: 33.33,
    });
    expect(row?.answers).toHaveLength(2);
  });

  it('leaves attempts that are still within the deadline or the 30s grace alone', async () => {
    const live = await startAttempt(ann);
    const grace = await startAttempt(bob);
    await setExpiry(grace, -(GRACE_MS - 5000));
    expect(await finalizeExpired()).toBe(0);
    expect((await Attempt.findById(live))?.status).toBe('in_progress');
    expect((await Attempt.findById(grace))?.status).toBe('in_progress');
  });

  it('is exact at the boundary: expiresAt + 30s < now', async () => {
    const id = await startAttempt(ann);
    const row = await Attempt.findById(id);
    const expiresAt = row!.expiresAt.getTime();
    expect(await finalizeExpired({ now: new Date(expiresAt + GRACE_MS) })).toBe(0);
    expect(await finalizeExpired({ now: new Date(expiresAt + GRACE_MS + 1) })).toBe(1);
  });

  it('is scoped to one student when given a studentId, and covers all students otherwise', async () => {
    const a = await startAttempt(ann);
    const b = await startAttempt(bob);
    await setExpiry(a, -(GRACE_MS + 1000));
    await setExpiry(b, -(GRACE_MS + 1000));

    const annRow = await Attempt.findById(a);
    expect(await finalizeExpired({ studentId: annRow!.student.toString() })).toBe(1);
    expect((await Attempt.findById(a))?.status).toBe('submitted');
    expect((await Attempt.findById(b))?.status).toBe('in_progress');

    expect(await finalizeExpired()).toBe(1);
    expect((await Attempt.findById(b))?.status).toBe('submitted');
  });

  it('is idempotent: a second run changes nothing, and a submitted attempt is never touched', async () => {
    const id = await startAttempt(ann);
    await saveAnswer(ann, id, 0, true);
    await ann.post(`/api/attempts/${id}/submit`).send();
    await setExpiry(id, -(GRACE_MS + 1000));
    expect(await finalizeExpired()).toBe(0);
    const row = await Attempt.findById(id);
    expect(row).toMatchObject({ autoSubmitted: false, score: 1 });

    const other = await startAttempt(bob);
    await setExpiry(other, -(GRACE_MS + 1000));
    expect(await finalizeExpired()).toBe(1);
    expect(await finalizeExpired()).toBe(0);
  });

  it('two runs at once finalize each attempt exactly once', async () => {
    const id = await startAttempt(ann);
    await setExpiry(id, -(GRACE_MS + 1000));
    const [x, y] = await Promise.all([finalizeExpired(), finalizeExpired()]);
    expect(x + y).toBe(1);
    expect((await Attempt.findById(id))?.status).toBe('submitted');
  });

  it('an attempt with no saved answers scores 0 of 3', async () => {
    const id = await startAttempt(ann);
    await setExpiry(id, -(GRACE_MS + 1000));
    await finalizeExpired();
    expect(await Attempt.findById(id)).toMatchObject({
      score: 0,
      total: 3,
      percentage: 0,
      autoSubmitted: true,
    });
  });
});

describe('finalizeExpired runs before student reads', () => {
  it('the test list shows an expired attempt as submitted, and only finalizes this student’s', async () => {
    const a = await startAttempt(ann);
    const b = await startAttempt(bob);
    await setExpiry(a, -(GRACE_MS + 1000));
    await setExpiry(b, -(GRACE_MS + 1000));

    const list = await ann.get('/api/tests');
    expect(list.body.data[0].status).toBe('submitted');
    expect((await Attempt.findById(a))?.autoSubmitted).toBe(true);
    expect((await Attempt.findById(b))?.status).toBe('in_progress'); // not Ann's business
  });

  it('start refuses (409, no retake) once the attempt has expired and been finalized', async () => {
    const a = await startAttempt(ann);
    await setExpiry(a, -(GRACE_MS + 1000));
    const res = await ann.post(`/api/tests/${fx.testId}/start`).send();
    expect(res.status).toBe(409);
    expect((await Attempt.findById(a))?.status).toBe('submitted');
  });

  it('start inside the grace still resumes the in-progress attempt', async () => {
    const a = await startAttempt(ann);
    await setExpiry(a, -5000);
    const res = await ann.post(`/api/tests/${fx.testId}/start`).send();
    expect(res.status).toBe(200);
    expect(res.body.data.attempt.id).toBe(a);
  });
});
