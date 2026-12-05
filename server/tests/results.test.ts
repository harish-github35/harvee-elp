import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Attempt } from '../src/modules/attempts/attempt.model.js';
import { GRACE_MS } from '../src/modules/attempts/finalize.js';
import { Enrollment } from '../src/modules/enrollments/enrollment.model.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';
import { addTest, enroll, makeCourse, takeTest, type Fixture } from './helpers/fixtures.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let ann: Agent;
let bob: Agent;
let annId: string;
let bobId: string;

// Fixture numbers
//   Course A: active tests T1, T2, T3 (3 questions each) and an inactive draft T4
//   Course B: one active test TB1
//   Ann (enrolled in A and B): T1 = 3/3 (100%), T2 = 0/3 (0%), T3 not started
//   Bob (enrolled in A):       T1 = 1/3 (33.33%)
let courseA: string;
let courseB: string;
let t1: Fixture;
let t2: Fixture;
let t3: Fixture;
let tb1: Fixture;
let annT1: string;
let annT2: string;
let bobT1: string;

beforeEach(async () => {
  await clearCollections();
  await createUser('admin', 'admin@example.com');
  annId = (await createUser('student', 'ann@example.com')).id as string;
  bobId = (await createUser('student', 'bob@example.com')).id as string;
  admin = await loginAgent(app, 'admin@example.com');
  ann = await loginAgent(app, 'ann@example.com');
  bob = await loginAgent(app, 'bob@example.com');

  courseA = await makeCourse(admin, 'Course A');
  courseB = await makeCourse(admin, 'Course B');
  t1 = await addTest(admin, courseA, { title: 'T1' });
  t2 = await addTest(admin, courseA, { title: 'T2' });
  t3 = await addTest(admin, courseA, { title: 'T3' });
  await addTest(admin, courseA, { title: 'T4 draft', active: false });
  tb1 = await addTest(admin, courseB, { title: 'TB1' });

  await enroll(ann, courseA);
  await enroll(ann, courseB);
  await enroll(bob, courseA);
  annT1 = await takeTest(ann, t1, 3);
  annT2 = await takeTest(ann, t2, 0);
  bobT1 = await takeTest(bob, t1, 1);
});

const expireBeyondGrace = (attemptId: string) =>
  Attempt.updateOne({ _id: attemptId }, { expiresAt: new Date(Date.now() - GRACE_MS - 5000) });

describe('role matrix', () => {
  it('anonymous 401; the wrong role 403', async () => {
    type Caller = Record<string, (p: string) => request.Test>;
    const studentOnly = ['/api/attempts/me', `/api/attempts/${annT1}`, '/api/dashboard/me'];
    const adminOnly = [`/api/tests/${t1.testId}/attempts`, '/api/dashboard/admin'];
    for (const path of [...studentOnly, ...adminOnly]) {
      expect((await (request(app) as unknown as Caller).get!(path)).status).toBe(401);
    }
    for (const path of studentOnly) expect((await admin.get(path)).status).toBe(403);
    for (const path of adminOnly) expect((await ann.get(path)).status).toBe(403);
  });
});

describe('GET /api/attempts/me (results history)', () => {
  it('lists my submitted results newest first, with scores', async () => {
    const res = await ann.get('/api/attempts/me');
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 });
    const [first, second] = res.body.data;
    expect(first).toMatchObject({
      attemptId: annT2,
      test: { id: t2.testId, title: 'T2' },
      course: { id: courseA, title: 'Course A' },
      score: 0,
      total: 3,
      percentage: 0,
      autoSubmitted: false,
    });
    expect(second).toMatchObject({ attemptId: annT1, score: 3, total: 3, percentage: 100 });
    expect(new Date(first.submittedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(second.submittedAt).getTime(),
    );
  });

  it('does not include other students’ results or in-progress attempts', async () => {
    await ann.post(`/api/tests/${t3.testId}/start`).send(); // in progress
    const ids = (await ann.get('/api/attempts/me')).body.data.map(
      (r: { attemptId: string }) => r.attemptId,
    );
    expect(ids).toEqual([annT2, annT1]);
    expect(ids).not.toContain(bobT1);
  });

  it('paginates and rejects a bad query', async () => {
    const p1 = await ann.get('/api/attempts/me?limit=1&page=1');
    const p2 = await ann.get('/api/attempts/me?limit=1&page=2');
    expect(p1.body.data.map((r: { attemptId: string }) => r.attemptId)).toEqual([annT2]);
    expect(p2.body.data.map((r: { attemptId: string }) => r.attemptId)).toEqual([annT1]);
    expect(p1.body.meta.total).toBe(2);
    expect((await ann.get('/api/attempts/me?page=0')).status).toBe(400);
    expect((await ann.get('/api/attempts/me?evil=1')).status).toBe(400);
  });

  it('shows an expired attempt as an auto-submitted result (finalized on read)', async () => {
    const started = await ann.post(`/api/tests/${t3.testId}/start`).send();
    const id = started.body.data.attempt.id as string;
    await ann.put(`/api/attempts/${id}/answers`).send({
      questionId: t3.questions[0]!.id,
      selectedOptionId: t3.questions[0]!.correctOptionId,
    });
    await expireBeyondGrace(id);

    const res = await ann.get('/api/attempts/me');
    expect(res.body.meta.total).toBe(3);
    expect(res.body.data.find((r: { attemptId: string }) => r.attemptId === id)).toMatchObject({
      autoSubmitted: true,
      score: 1,
      total: 3,
      percentage: 33.33,
    });
  });

  it('hides results of a disabled course and restores them on re-enable', async () => {
    await admin.patch(`/api/courses/${courseA}/status`).send({ status: 'disabled' });
    expect((await ann.get('/api/attempts/me')).body.data).toEqual([]);
    expect((await ann.get(`/api/attempts/${annT1}`)).status).toBe(404);
    await admin.patch(`/api/courses/${courseA}/status`).send({ status: 'enabled' });
    expect((await ann.get('/api/attempts/me')).body.meta.total).toBe(2);
    expect((await ann.get(`/api/attempts/${annT1}`)).status).toBe(200);
  });
});

describe('GET /api/attempts/:id (review)', () => {
  it('shows every question with the correct option, my choice and whether it was right', async () => {
    const started = await bob.post(`/api/tests/${t2.testId}/start`).send();
    const id = started.body.data.attempt.id as string;
    // answer only Q1 correctly and Q2 wrongly; leave Q3 blank
    await bob.put(`/api/attempts/${id}/answers`).send({
      questionId: t2.questions[0]!.id,
      selectedOptionId: t2.questions[0]!.correctOptionId,
    });
    await bob.put(`/api/attempts/${id}/answers`).send({
      questionId: t2.questions[1]!.id,
      selectedOptionId: t2.questions[1]!.wrongOptionId,
    });
    await bob.post(`/api/attempts/${id}/submit`).send();

    const res = await bob.get(`/api/attempts/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.attempt).toMatchObject({ id, score: 1, total: 3, percentage: 33.33 });
    expect(res.body.data.test).toMatchObject({ id: t2.testId, title: 'T2', courseId: courseA });
    const [q1, q2, q3] = res.body.data.questions;
    expect(q1).toMatchObject({
      id: t2.questions[0]!.id,
      correctOptionId: t2.questions[0]!.correctOptionId,
      selectedOptionId: t2.questions[0]!.correctOptionId,
      isCorrect: true,
    });
    expect(q2).toMatchObject({
      correctOptionId: t2.questions[1]!.correctOptionId,
      selectedOptionId: t2.questions[1]!.wrongOptionId,
      isCorrect: false,
    });
    expect(q3).toMatchObject({ selectedOptionId: null, isCorrect: false });
    expect(q1.options).toHaveLength(3);
  });

  it('is 409 while the attempt is still in progress (no correct answers before submitting)', async () => {
    const started = await bob.post(`/api/tests/${t3.testId}/start`).send();
    const res = await bob.get(`/api/attempts/${started.body.data.attempt.id}`);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).not.toMatch(/correctOptionId/);
  });

  it('an expired attempt is finalized by the read, then reviewable', async () => {
    const started = await bob.post(`/api/tests/${t3.testId}/start`).send();
    const id = started.body.data.attempt.id as string;
    await expireBeyondGrace(id);
    const res = await bob.get(`/api/attempts/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.attempt.autoSubmitted).toBe(true);
  });

  it('another student’s attempt is 404 (never 403), unknown is 404, bad id is 400', async () => {
    expect((await bob.get(`/api/attempts/${annT1}`)).status).toBe(404);
    expect((await ann.get(`/api/attempts/${NO_SUCH_ID}`)).status).toBe(404);
    expect((await ann.get('/api/attempts/zzz')).status).toBe(400);
  });
});

describe('GET /api/tests/:id/attempts (admin)', () => {
  it('lists every student’s attempt on the test, with names and scores', async () => {
    const res = await admin.get(`/api/tests/${t1.testId}/attempts`);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    const byEmail = Object.fromEntries(
      res.body.data.map((a: { student: { email: string } }) => [a.student.email, a]),
    );
    expect(byEmail['ann@example.com']).toMatchObject({
      attemptId: annT1,
      student: { id: annId, name: 'Student' },
      status: 'submitted',
      score: 3,
      total: 3,
      percentage: 100,
    });
    expect(byEmail['bob@example.com']).toMatchObject({
      attemptId: bobT1,
      student: { id: bobId },
      score: 1,
      percentage: 33.33,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('includes in-progress attempts (no score yet) and can filter by status', async () => {
    await ann.post(`/api/tests/${t3.testId}/start`).send();
    const all = await admin.get(`/api/tests/${t3.testId}/attempts`);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.data[0]).toMatchObject({ status: 'in_progress' });
    expect(all.body.data[0]).not.toHaveProperty('score');
    expect(all.body.data[0]).not.toHaveProperty('submittedAt');

    expect(
      (await admin.get(`/api/tests/${t3.testId}/attempts?status=submitted`)).body.data,
    ).toEqual([]);
    expect(
      (await admin.get(`/api/tests/${t1.testId}/attempts?status=submitted`)).body.meta.total,
    ).toBe(2);
    expect((await admin.get(`/api/tests/${t1.testId}/attempts?status=bogus`)).status).toBe(400);
  });

  it('finalizes expired attempts of ALL students before listing', async () => {
    const a = (await ann.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    const b = (await bob.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    await expireBeyondGrace(a);
    await expireBeyondGrace(b);
    const res = await admin.get(`/api/tests/${t3.testId}/attempts`);
    expect(res.body.data.map((x: { status: string }) => x.status)).toEqual([
      'submitted',
      'submitted',
    ]);
    expect(res.body.data.every((x: { autoSubmitted: boolean }) => x.autoSubmitted)).toBe(true);
  });

  it('paginates; unknown test 404; bad id 400', async () => {
    const p2 = await admin.get(`/api/tests/${t1.testId}/attempts?limit=1&page=2`);
    expect(p2.body.data).toHaveLength(1);
    expect(p2.body.meta).toEqual({ page: 2, limit: 1, total: 2 });
    expect((await admin.get(`/api/tests/${NO_SUCH_ID}/attempts`)).status).toBe(404);
    expect((await admin.get('/api/tests/zzz/attempts')).status).toBe(400);
  });
});

describe('progress on the admin enrolled-students list', () => {
  it('has the exact numbers for the fixture', async () => {
    const res = await admin.get(`/api/courses/${courseA}/enrollments`);
    expect(res.status).toBe(200);
    const byEmail = Object.fromEntries(
      res.body.data.map((r: { student: { email: string }; progress: unknown }) => [
        r.student.email,
        r.progress,
      ]),
    );
    // Course A has 3 active tests (the draft T4 does not count)
    expect(byEmail['ann@example.com']).toEqual({
      activeTestCount: 3,
      submittedCount: 2,
      progressPercentage: 66.67,
      averagePercentage: 50,
    });
    expect(byEmail['bob@example.com']).toEqual({
      activeTestCount: 3,
      submittedCount: 1,
      progressPercentage: 33.33,
      averagePercentage: 33.33,
    });
  });

  it('is per course: Ann has nothing submitted in course B', async () => {
    const res = await admin.get(`/api/courses/${courseB}/enrollments`);
    expect(res.body.data[0].progress).toEqual({
      activeTestCount: 1,
      submittedCount: 0,
      progressPercentage: 0,
      averagePercentage: null,
    });
  });

  it('only counts active tests: deactivating T2 changes the ratio and the average', async () => {
    await admin.patch(`/api/tests/${t2.testId}/active`).send({ isActive: false });
    const res = await admin.get(`/api/courses/${courseA}/enrollments`);
    const ann_ = res.body.data.find(
      (r: { student: { email: string } }) => r.student.email === 'ann@example.com',
    );
    expect(ann_.progress).toEqual({
      activeTestCount: 2,
      submittedCount: 1,
      progressPercentage: 50,
      averagePercentage: 100,
    });
  });

  it('counts an expired attempt only once it is finalized (the list finalizes first)', async () => {
    const id = (await ann.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    await expireBeyondGrace(id);
    const res = await admin.get(`/api/courses/${courseA}/enrollments`);
    const ann_ = res.body.data.find(
      (r: { student: { email: string } }) => r.student.email === 'ann@example.com',
    );
    expect(ann_.progress).toMatchObject({ submittedCount: 3, progressPercentage: 100 });
    expect(ann_.progress.averagePercentage).toBe(33.33); // (100 + 0 + 0) / 3
  });
});

describe('GET /api/dashboard/me', () => {
  it('shows enrolled courses with progress, totals and recent results (fixture numbers)', async () => {
    const res = await ann.get('/api/dashboard/me');
    expect(res.status).toBe(200);
    const { totals, courses, recentResults } = res.body.data;

    expect(totals).toEqual({ enrolledCourses: 2, submittedCount: 2, averagePercentage: 50 });
    const byTitle = Object.fromEntries(
      courses.map((c: { course: { title: string }; progress: unknown }) => [
        c.course.title,
        c.progress,
      ]),
    );
    expect(byTitle['Course A']).toEqual({
      activeTestCount: 3,
      submittedCount: 2,
      progressPercentage: 66.67,
      averagePercentage: 50,
    });
    expect(byTitle['Course B']).toEqual({
      activeTestCount: 1,
      submittedCount: 0,
      progressPercentage: 0,
      averagePercentage: null,
    });
    expect(recentResults.map((r: { attemptId: string }) => r.attemptId)).toEqual([annT2, annT1]);
    expect(Object.keys(courses[0].course).sort()).toEqual([
      'createdAt',
      'description',
      'id',
      'title',
    ]);
  });

  it('is empty-but-valid for a student with no enrollments', async () => {
    await createUser('student', 'new@example.com');
    const fresh = await loginAgent(app, 'new@example.com');
    const res = await fresh.get('/api/dashboard/me');
    expect(res.body.data).toEqual({
      totals: { enrolledCourses: 0, submittedCount: 0, averagePercentage: null },
      courses: [],
      recentResults: [],
    });
  });

  it('hides a disabled course and its results', async () => {
    await admin.patch(`/api/courses/${courseA}/status`).send({ status: 'disabled' });
    const { totals, courses, recentResults } = (await ann.get('/api/dashboard/me')).body.data;
    expect(courses.map((c: { course: { title: string } }) => c.course.title)).toEqual(['Course B']);
    expect(recentResults).toEqual([]);
    expect(totals).toEqual({ enrolledCourses: 1, submittedCount: 0, averagePercentage: null });
  });

  it('finalizes this student’s expired attempts first, and leaves other students alone', async () => {
    const a = (await ann.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    const b = (await bob.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    await expireBeyondGrace(a);
    await expireBeyondGrace(b);

    const res = await ann.get('/api/dashboard/me');
    expect(res.body.data.totals.submittedCount).toBe(3);
    expect((await Attempt.findById(a))?.status).toBe('submitted');
    expect((await Attempt.findById(b))?.status).toBe('in_progress'); // Bob's, untouched
  });

  it('shows only the 5 most recent results, newest first', async () => {
    const extra: string[] = [];
    for (const title of ['E1', 'E2', 'E3', 'E4']) {
      const fx = await addTest(admin, courseB, { title });
      extra.push(await takeTest(ann, fx, 2));
    }
    await takeTest(ann, tb1, 3);
    const { recentResults, totals } = (await ann.get('/api/dashboard/me')).body.data;
    expect(recentResults).toHaveLength(5);
    expect(recentResults[0].test.title).toBe('TB1');
    expect(recentResults.map((r: { attemptId: string }) => r.attemptId).slice(1)).toEqual(
      [...extra].reverse(),
    );
    expect(totals.submittedCount).toBe(7);
  });
});

describe('GET /api/dashboard/admin', () => {
  it('has the exact counts and the recent lists for the fixture', async () => {
    await ann.post(`/api/tests/${t3.testId}/start`).send(); // one in-progress attempt
    const res = await admin.get('/api/dashboard/admin');
    expect(res.status).toBe(200);
    const { counts, recentEnrollments, recentSubmissions } = res.body.data;

    expect(counts).toEqual({
      students: 2,
      courses: 2,
      tests: 5, // T1 T2 T3 T4(draft) TB1
      submittedAttempts: 3, // annT1 annT2 bobT1
      inProgressAttempts: 1,
    });
    expect(recentEnrollments).toHaveLength(3);
    expect(recentEnrollments[0]).toMatchObject({
      student: { email: 'bob@example.com' },
      course: { title: 'Course A' },
    });
    expect(recentSubmissions.map((s: { attemptId: string }) => s.attemptId)).toEqual([
      bobT1,
      annT2,
      annT1,
    ]);
    expect(recentSubmissions[0]).toMatchObject({
      student: { email: 'bob@example.com' },
      test: { title: 'T1' },
      course: { title: 'Course A' },
      score: 1,
      total: 3,
      percentage: 33.33,
      autoSubmitted: false,
    });
  });

  it('counts an expired attempt only once it is finalized, and not one still inside the grace', async () => {
    const expired = (await ann.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    const inGrace = (await bob.post(`/api/tests/${t3.testId}/start`).send()).body.data.attempt.id;
    await expireBeyondGrace(expired);
    await Attempt.updateOne({ _id: inGrace }, { expiresAt: new Date(Date.now() - 5000) });

    // before the dashboard runs, the database still says "in progress"
    expect(await Attempt.countDocuments({ status: 'in_progress' })).toBe(2);

    const { counts } = (await admin.get('/api/dashboard/admin')).body.data;
    expect(counts.submittedAttempts).toBe(4);
    expect(counts.inProgressAttempts).toBe(1);
    expect((await Attempt.findById(expired))?.autoSubmitted).toBe(true);
    expect((await Attempt.findById(inGrace))?.status).toBe('in_progress');
  });

  it('shows only the 10 most recent enrollments and submissions', async () => {
    const batch = await Promise.all(
      Array.from({ length: 11 }, (_, i) => createUser('student', `extra${i}@example.com`)),
    );
    for (const u of batch) {
      await Enrollment.create({ student: u._id, course: courseB });
      await Attempt.create({
        student: u._id,
        test: tb1.testId,
        status: 'submitted',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        score: 1,
        total: 3,
        percentage: 33.33,
      });
    }
    const { counts, recentEnrollments, recentSubmissions } = (
      await admin.get('/api/dashboard/admin')
    ).body.data;
    expect(counts.students).toBe(13);
    expect(recentEnrollments).toHaveLength(10);
    expect(recentSubmissions).toHaveLength(10);
    expect(recentEnrollments[0].student.email).toMatch(/^extra/);
    // the 3 original submissions are older than all 11 extras, so none of them appear
    expect(
      recentSubmissions.every((s: { student: { email: string } }) =>
        /^extra/.test(s.student.email),
      ),
    ).toBe(true);
  });

  it('is zeroed and valid on an empty system', async () => {
    await clearCollections();
    await createUser('admin', 'admin@example.com');
    const fresh = await loginAgent(app, 'admin@example.com');
    expect((await fresh.get('/api/dashboard/admin')).body.data).toEqual({
      counts: { students: 0, courses: 0, tests: 0, submittedAttempts: 0, inProgressAttempts: 0 },
      recentEnrollments: [],
      recentSubmissions: [],
    });
  });
});
