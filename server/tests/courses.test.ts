import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Course } from '../src/modules/courses/course.model.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let student: Agent;
let adminId: string;

beforeEach(async () => {
  await clearCollections();
  adminId = (await createUser('admin', 'admin@example.com')).id as string;
  await createUser('student', 'student@example.com');
  admin = await loginAgent(app, 'admin@example.com');
  student = await loginAgent(app, 'student@example.com');
});

const body = (over: Record<string, unknown> = {}) => ({
  title: 'Intro to TypeScript',
  description: 'Types for JavaScript developers',
  ...over,
});

async function makeCourse(over: Record<string, unknown> = {}) {
  const res = await admin.post('/api/courses').send(body(over));
  expect(res.status).toBe(201);
  return res.body.data as { id: string; title: string; status: string };
}

describe('role matrix', () => {
  const adminRoutes: [string, string][] = [
    ['post', '/api/courses'],
    ['patch', `/api/courses/${NO_SUCH_ID}`],
    ['patch', `/api/courses/${NO_SUCH_ID}/status`],
    ['delete', `/api/courses/${NO_SUCH_ID}`],
  ];

  it.each(adminRoutes)('anonymous gets 401 on %s %s', async (method, path) => {
    const res = await (request(app) as unknown as Record<string, (p: string) => request.Test>)[
      method
    ]!(path);
    expect(res.status).toBe(401);
  });

  it.each(adminRoutes)('a student gets 403 on %s %s', async (method, path) => {
    const res = await (student as unknown as Record<string, (p: string) => request.Test>)[method]!(
      path,
    ).send({});
    expect(res.status).toBe(403);
  });

  it('the catalogue needs a login', async () => {
    expect((await request(app).get('/api/courses')).status).toBe(401);
    expect((await request(app).get(`/api/courses/${NO_SUCH_ID}`)).status).toBe(401);
  });
});

describe('create', () => {
  it('creates an enabled course owned by the admin', async () => {
    const res = await admin
      .post('/api/courses')
      .send(body({ thumbnailUrl: 'https://example.com/a.png' }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Intro to TypeScript',
      status: 'enabled',
      createdBy: adminId,
      thumbnailUrl: 'https://example.com/a.png',
    });
  });

  it('trims the title and works without a thumbnail', async () => {
    const res = await admin.post('/api/courses').send(body({ title: '  Padded  ' }));
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Padded');
    expect(res.body.data).not.toHaveProperty('thumbnailUrl');
  });

  it('a duplicate title gives 409, ignoring case and spaces', async () => {
    await makeCourse({ title: 'Intro' });
    const dup = await admin.post('/api/courses').send(body({ title: '  iNTRO ' }));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    expect(await Course.countDocuments()).toBe(1);
  });

  it('two creates with the same title at once leave one course', async () => {
    const results = await Promise.all([
      admin.post('/api/courses').send(body()),
      admin.post('/api/courses').send(body()),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Course.countDocuments()).toBe(1);
  });

  it.each([
    ['missing title', { title: undefined }],
    ['blank title', { title: '   ' }],
    ['title over 120 chars', { title: 'x'.repeat(121) }],
    ['missing description', { description: undefined }],
    ['status in body (mass assignment)', { status: 'disabled' }],
    ['createdBy in body (mass assignment)', { createdBy: NO_SUCH_ID }],
    ['unknown key', { foo: 1 }],
    ['non-string title', { title: { $ne: '' } }],
  ])('rejects %s with 400', async (_label, over) => {
    const res = await admin.post('/api/courses').send(body(over));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await Course.countDocuments()).toBe(0);
  });
});

describe('thumbnailUrl validation', () => {
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/a.png',
    'file:///etc/passwd',
    '//example.com/a.png',
    'not a url',
    'http://',
    '',
    `https://example.com/${'a'.repeat(2100)}`,
  ])('rejects %j', async (thumbnailUrl) => {
    const res = await admin.post('/api/courses').send(body({ thumbnailUrl }));
    expect(res.status).toBe(400);
    expect(await Course.countDocuments()).toBe(0);
  });

  it.each(['http://example.com/a.png', 'https://cdn.example.com/x/y.jpg?w=200'])(
    'accepts %s',
    async (u) => {
      const res = await admin.post('/api/courses').send(body({ thumbnailUrl: u }));
      expect(res.status).toBe(201);
    },
  );

  it('update also rejects javascript: and accepts null to clear', async () => {
    const c = await makeCourse({ thumbnailUrl: 'https://example.com/a.png' });
    const bad = await admin
      .patch(`/api/courses/${c.id}`)
      .send({ thumbnailUrl: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    const cleared = await admin.patch(`/api/courses/${c.id}`).send({ thumbnailUrl: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data).not.toHaveProperty('thumbnailUrl');
  });
});

describe('list and detail', () => {
  it('admin sees every course, students only enabled ones', async () => {
    await makeCourse({ title: 'A' });
    const b = await makeCourse({ title: 'B' });
    await admin.patch(`/api/courses/${b.id}/status`).send({ status: 'disabled' });

    const adminList = await admin.get('/api/courses');
    expect(adminList.body.data.map((c: { title: string }) => c.title).sort()).toEqual(['A', 'B']);
    expect(adminList.body.meta).toEqual({ page: 1, limit: 20, total: 2 });

    const studentList = await student.get('/api/courses');
    expect(studentList.status).toBe(200);
    expect(studentList.body.data.map((c: { title: string }) => c.title)).toEqual(['A']);
    expect(studentList.body.meta.total).toBe(1);
  });

  it('students cannot reach disabled courses via the status filter', async () => {
    const c = await makeCourse();
    await admin.patch(`/api/courses/${c.id}/status`).send({ status: 'disabled' });
    const res = await student.get('/api/courses?status=disabled');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('admin can filter by status', async () => {
    await makeCourse({ title: 'A' });
    const b = await makeCourse({ title: 'B' });
    await admin.patch(`/api/courses/${b.id}/status`).send({ status: 'disabled' });
    const res = await admin.get('/api/courses?status=disabled');
    expect(res.body.data.map((c: { title: string }) => c.title)).toEqual(['B']);
  });

  it('paginates, newest first', async () => {
    for (const t of ['One', 'Two', 'Three']) await makeCourse({ title: t });
    const p1 = await admin.get('/api/courses?limit=2&page=1');
    const p2 = await admin.get('/api/courses?limit=2&page=2');
    expect(p1.body.data.map((c: { title: string }) => c.title)).toEqual(['Three', 'Two']);
    expect(p2.body.data.map((c: { title: string }) => c.title)).toEqual(['One']);
    expect(p2.body.meta).toEqual({ page: 2, limit: 2, total: 3 });
  });

  it.each(['page=0', 'limit=101', 'limit=abc', 'status=bogus', 'status[$ne]=x', 'evil=1'])(
    'rejects bad query %s with 400',
    async (qs) => {
      expect((await admin.get(`/api/courses?${qs}`)).status).toBe(400);
    },
  );

  it('students get an allow-listed course (no status, createdBy, updatedAt)', async () => {
    const c = await makeCourse({ thumbnailUrl: 'https://example.com/a.png' });
    const list = await student.get('/api/courses');
    const detail = await student.get(`/api/courses/${c.id}`);
    for (const item of [list.body.data[0], detail.body.data]) {
      expect(Object.keys(item).sort()).toEqual([
        'createdAt',
        'description',
        'id',
        'thumbnailUrl',
        'title',
      ]);
    }
  });

  it('admin detail includes status and createdBy', async () => {
    const c = await makeCourse();
    const res = await admin.get(`/api/courses/${c.id}`);
    expect(res.body.data).toMatchObject({ status: 'enabled', createdBy: adminId });
  });

  it('a disabled course is 404 for a student but 200 for the admin', async () => {
    const c = await makeCourse();
    await admin.patch(`/api/courses/${c.id}/status`).send({ status: 'disabled' });
    const hidden = await student.get(`/api/courses/${c.id}`);
    expect(hidden.status).toBe(404);
    expect(hidden.body.error.code).toBe('NOT_FOUND');
    expect((await admin.get(`/api/courses/${c.id}`)).status).toBe(200);
  });

  it('an invalid id is 400 and an unknown id is 404', async () => {
    expect((await student.get('/api/courses/not-an-id')).status).toBe(400);
    expect((await student.get(`/api/courses/${NO_SUCH_ID}`)).status).toBe(404);
  });
});

describe('update', () => {
  it('updates only the fields sent', async () => {
    const c = await makeCourse();
    const res = await admin.patch(`/api/courses/${c.id}`).send({ description: 'New text' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Intro to TypeScript', description: 'New text' });
  });

  it('renaming to an existing title (any case) gives 409; keeping its own title is fine', async () => {
    await makeCourse({ title: 'Alpha' });
    const b = await makeCourse({ title: 'Beta' });
    const clash = await admin.patch(`/api/courses/${b.id}`).send({ title: 'ALPHA' });
    expect(clash.status).toBe(409);
    const same = await admin.patch(`/api/courses/${b.id}`).send({ title: 'beta' });
    expect(same.status).toBe(200);
  });

  it('rejects an empty body, status in the body and unknown keys', async () => {
    const c = await makeCourse();
    for (const bad of [{}, { status: 'disabled' }, { createdBy: adminId }, { foo: 1 }]) {
      expect((await admin.patch(`/api/courses/${c.id}`).send(bad)).status).toBe(400);
    }
  });

  it('404 for an unknown course, 400 for a bad id', async () => {
    expect((await admin.patch(`/api/courses/${NO_SUCH_ID}`).send({ title: 'x' })).status).toBe(404);
    expect((await admin.patch('/api/courses/zzz').send({ title: 'x' })).status).toBe(400);
  });
});

describe('status toggle', () => {
  it('disable hides the course from the catalogue, enable brings it back', async () => {
    const c = await makeCourse();
    const off = await admin.patch(`/api/courses/${c.id}/status`).send({ status: 'disabled' });
    expect(off.status).toBe(200);
    expect(off.body.data.status).toBe('disabled');
    expect((await student.get('/api/courses')).body.data).toEqual([]);

    const on = await admin.patch(`/api/courses/${c.id}/status`).send({ status: 'enabled' });
    expect(on.body.data.status).toBe('enabled');
    expect((await student.get('/api/courses')).body.data).toHaveLength(1);
  });

  it('is idempotent, and rejects a bad status, extra keys and unknown courses', async () => {
    const c = await makeCourse();
    const again = await admin.patch(`/api/courses/${c.id}/status`).send({ status: 'enabled' });
    expect(again.status).toBe(200);
    for (const bad of [{ status: 'archived' }, {}, { status: 'enabled', title: 'x' }]) {
      expect((await admin.patch(`/api/courses/${c.id}/status`).send(bad)).status).toBe(400);
    }
    expect(
      (await admin.patch(`/api/courses/${NO_SUCH_ID}/status`).send({ status: 'enabled' })).status,
    ).toBe(404);
  });
});

describe('delete', () => {
  it('deletes a course, then it is gone', async () => {
    const c = await makeCourse();
    expect((await admin.delete(`/api/courses/${c.id}`)).status).toBe(204);
    expect((await admin.get(`/api/courses/${c.id}`)).status).toBe(404);
    expect((await admin.delete(`/api/courses/${c.id}`)).status).toBe(404);
  });

  it('400 for a bad id', async () => {
    expect((await admin.delete('/api/courses/zzz')).status).toBe(400);
  });
});
