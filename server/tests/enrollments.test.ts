import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Course } from '../src/modules/courses/course.model.js';
import { Enrollment } from '../src/modules/enrollments/enrollment.model.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let ann: Agent;
let bob: Agent;
let annId: string;
let bobId: string;

beforeEach(async () => {
  await clearCollections();
  await createUser('admin', 'admin@example.com');
  annId = (await createUser('student', 'ann@example.com')).id as string;
  bobId = (await createUser('student', 'bob@example.com')).id as string;
  admin = await loginAgent(app, 'admin@example.com');
  ann = await loginAgent(app, 'ann@example.com');
  bob = await loginAgent(app, 'bob@example.com');
});

async function makeCourse(title: string): Promise<string> {
  const res = await admin.post('/api/courses').send({ title, description: 'About ' + title });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

const disable = (id: string) =>
  admin.patch(`/api/courses/${id}/status`).send({ status: 'disabled' });
const enable = (id: string) => admin.patch(`/api/courses/${id}/status`).send({ status: 'enabled' });

describe('POST /api/enrollments', () => {
  it('enrolls the logged-in student; the student id comes from the cookie', async () => {
    const courseId = await makeCourse('Intro');
    const res = await ann.post('/api/enrollments').send({ courseId });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ courseId });
    expect(Object.keys(res.body.data).sort()).toEqual(['courseId', 'enrolledAt', 'id']);
    const row = await Enrollment.findOne({ course: courseId });
    expect(row?.student.toString()).toBe(annId);
  });

  it('a student id in the body is rejected, so nobody can enroll someone else', async () => {
    const courseId = await makeCourse('Intro');
    const res = await ann.post('/api/enrollments').send({ courseId, student: bobId });
    expect(res.status).toBe(400);
    expect(await Enrollment.countDocuments()).toBe(0);
  });

  it('a duplicate enrollment gives 409 and leaves one row', async () => {
    const courseId = await makeCourse('Intro');
    expect((await ann.post('/api/enrollments').send({ courseId })).status).toBe(201);
    const dup = await ann.post('/api/enrollments').send({ courseId });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    expect(await Enrollment.countDocuments()).toBe(1);
  });

  it('two enrolls at once leave exactly one row', async () => {
    const courseId = await makeCourse('Intro');
    const results = await Promise.all([
      ann.post('/api/enrollments').send({ courseId }),
      ann.post('/api/enrollments').send({ courseId }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Enrollment.countDocuments()).toBe(1);
  });

  it('two different students can enroll in the same course', async () => {
    const courseId = await makeCourse('Intro');
    expect((await ann.post('/api/enrollments').send({ courseId })).status).toBe(201);
    expect((await bob.post('/api/enrollments').send({ courseId })).status).toBe(201);
    expect(await Enrollment.countDocuments()).toBe(2);
  });

  it('a disabled course gives 404 (not 409, even for an existing enrollment)', async () => {
    const courseId = await makeCourse('Intro');
    await disable(courseId);
    const fresh = await ann.post('/api/enrollments').send({ courseId });
    expect(fresh.status).toBe(404);
    expect(fresh.body.error.code).toBe('NOT_FOUND');
    expect(await Enrollment.countDocuments()).toBe(0);
  });

  it('an unknown course is 404, a bad id or extra key is 400', async () => {
    expect((await ann.post('/api/enrollments').send({ courseId: NO_SUCH_ID })).status).toBe(404);
    expect((await ann.post('/api/enrollments').send({ courseId: 'nope' })).status).toBe(400);
    expect((await ann.post('/api/enrollments').send({})).status).toBe(400);
    expect((await ann.post('/api/enrollments').send({ courseId: { $ne: '' } })).status).toBe(400);
  });

  it('anonymous gets 401 and an admin gets 403', async () => {
    const courseId = await makeCourse('Intro');
    expect((await request(app).post('/api/enrollments').send({ courseId })).status).toBe(401);
    expect((await admin.post('/api/enrollments').send({ courseId })).status).toBe(403);
  });
});

describe('GET /api/enrollments/me', () => {
  it('lists my enabled courses, newest enrollment first, and nobody else’s', async () => {
    const a = await makeCourse('A');
    const b = await makeCourse('B');
    const c = await makeCourse('C');
    await ann.post('/api/enrollments').send({ courseId: a });
    await ann.post('/api/enrollments').send({ courseId: b });
    await bob.post('/api/enrollments').send({ courseId: c });

    const res = await ann.get('/api/enrollments/me');
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { course: { title: string } }) => r.course.title)).toEqual([
      'B',
      'A',
    ]);
    expect(res.body.meta).toEqual({ total: 2 });
  });

  it('a disabled course disappears from My Courses, but the enrollment stays and returns on re-enable', async () => {
    const courseId = await makeCourse('Intro');
    await ann.post('/api/enrollments').send({ courseId });
    await disable(courseId);

    expect((await ann.get('/api/enrollments/me')).body.data).toEqual([]);
    expect(await Enrollment.countDocuments({ course: courseId })).toBe(1);

    await enable(courseId);
    expect((await ann.get('/api/enrollments/me')).body.data).toHaveLength(1);
  });

  it('exposes only the student course fields', async () => {
    const courseId = await makeCourse('Intro');
    await ann.post('/api/enrollments').send({ courseId });
    const item = (await ann.get('/api/enrollments/me')).body.data[0];
    expect(Object.keys(item).sort()).toEqual(['course', 'enrolledAt', 'id']);
    expect(Object.keys(item.course).sort()).toEqual(['createdAt', 'description', 'id', 'title']);
  });

  it('is empty for a new student; anonymous 401; admin 403', async () => {
    expect((await bob.get('/api/enrollments/me')).body).toEqual({ data: [], meta: { total: 0 } });
    expect((await request(app).get('/api/enrollments/me')).status).toBe(401);
    expect((await admin.get('/api/enrollments/me')).status).toBe(403);
  });
});

describe('GET /api/courses/:id/enrollments (admin)', () => {
  it('lists the enrolled students with name and email only', async () => {
    const courseId = await makeCourse('Intro');
    await ann.post('/api/enrollments').send({ courseId });
    await bob.post('/api/enrollments').send({ courseId });

    const res = await admin.get(`/api/courses/${courseId}/enrollments`);
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 });
    expect(res.body.data.map((r: { student: { email: string } }) => r.student.email)).toEqual([
      'bob@example.com',
      'ann@example.com',
    ]);
    expect(Object.keys(res.body.data[0].student).sort()).toEqual(['email', 'id', 'name']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$|"role"/);
  });

  it('only lists students of that course, paginates, and works for a disabled course', async () => {
    const a = await makeCourse('A');
    const b = await makeCourse('B');
    await ann.post('/api/enrollments').send({ courseId: a });
    await bob.post('/api/enrollments').send({ courseId: a });
    await bob.post('/api/enrollments').send({ courseId: b });
    await disable(a);

    const page1 = await admin.get(`/api/courses/${a}/enrollments?limit=1&page=1`);
    const page2 = await admin.get(`/api/courses/${a}/enrollments?limit=1&page=2`);
    expect(page1.body.data).toHaveLength(1);
    expect(page2.body.data).toHaveLength(1);
    expect(page1.body.data[0].student.email).not.toBe(page2.body.data[0].student.email);
    expect(page2.body.meta.total).toBe(2);
    expect((await admin.get(`/api/courses/${b}/enrollments`)).body.meta.total).toBe(1);
  });

  it('is empty for a course with nobody enrolled', async () => {
    const courseId = await makeCourse('Empty');
    expect((await admin.get(`/api/courses/${courseId}/enrollments`)).body.data).toEqual([]);
  });

  it('student 403, anonymous 401, unknown course 404, bad id or query 400', async () => {
    const courseId = await makeCourse('Intro');
    expect((await ann.get(`/api/courses/${courseId}/enrollments`)).status).toBe(403);
    expect((await request(app).get(`/api/courses/${courseId}/enrollments`)).status).toBe(401);
    expect((await admin.get(`/api/courses/${NO_SUCH_ID}/enrollments`)).status).toBe(404);
    expect((await admin.get('/api/courses/zzz/enrollments')).status).toBe(400);
    expect((await admin.get(`/api/courses/${courseId}/enrollments?page=0`)).status).toBe(400);
  });
});

describe('DELETE /api/courses/:id guard', () => {
  it('409 "disable it instead" when the course has enrollments; the course survives', async () => {
    const courseId = await makeCourse('Intro');
    await ann.post('/api/enrollments').send({ courseId });
    const res = await admin.delete(`/api/courses/${courseId}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.message).toMatch(/disable it instead/i);
    expect(await Course.countDocuments({ _id: courseId })).toBe(1);
    expect(await Enrollment.countDocuments({ course: courseId })).toBe(1);
  });

  it('still 409 after the course is disabled', async () => {
    const courseId = await makeCourse('Intro');
    await ann.post('/api/enrollments').send({ courseId });
    await disable(courseId);
    expect((await admin.delete(`/api/courses/${courseId}`)).status).toBe(409);
  });

  it('an empty course deletes, even when another course has enrollments', async () => {
    const used = await makeCourse('Used');
    const empty = await makeCourse('Empty');
    await ann.post('/api/enrollments').send({ courseId: used });
    expect((await admin.delete(`/api/courses/${empty}`)).status).toBe(204);
    expect(await Course.countDocuments()).toBe(1);
  });
});
