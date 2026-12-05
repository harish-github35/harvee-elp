import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { configureMongoose } from '../src/lib/db.js';
import { Course } from '../src/modules/courses/course.model.js';
import { Enrollment } from '../src/modules/enrollments/enrollment.model.js';
import { User } from '../src/modules/auth/user.model.js';
import { createUser, loginAgent, PASSWORD } from './helpers/auth.js';
import { clearCollections, useTestDb } from './helpers/db.js';
import { enroll, makeActiveTest, takeTest, type Fixture } from './helpers/fixtures.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let student: Agent;
let fx: Fixture;

beforeEach(async () => {
  await clearCollections();
  await createUser('admin', 'admin@example.com');
  await createUser('student', 'student@example.com');
  admin = await loginAgent(app, 'admin@example.com');
  student = await loginAgent(app, 'student@example.com');
  fx = await makeActiveTest(admin);
});

const OPERATOR_PAYLOADS: [string, unknown][] = [
  ['$ne', { $ne: '' }],
  ['$gt', { $gt: '' }],
  ['$regex', { $regex: '.*' }],
  ['$where', { $where: 'sleep(1000)' }],
  ['$in', { $in: ['admin@example.com'] }],
  ['$or in an object', { $or: [{ a: 1 }] }],
];

describe('NoSQL operator injection is rejected, never evaluated', () => {
  it.each(OPERATOR_PAYLOADS)('login email as %s -> 400 and no cookie', async (_n, payload) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: payload, password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it.each(OPERATOR_PAYLOADS)('login password as %s -> 400', async (_n, payload) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: payload });
    expect(res.status).toBe(400);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('classic SQL / JS-style strings in the email are just a wrong credential (401)', async () => {
    for (const email of [
      "admin@example.com' OR '1'='1",
      "' || '1'=='1",
      'admin@example.com"; db.users.drop(); "',
      '{"$ne":""}',
    ]) {
      const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
      expect(res.status).toBe(401);
    }
  });

  it.each(OPERATOR_PAYLOADS)('register name/email/password as %s -> 400', async (_n, payload) => {
    const base = { name: 'Eve', email: 'eve@example.com', password: 'Passw0rd1' };
    for (const field of ['name', 'email', 'password'] as const) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...base, [field]: payload });
      expect(res.status).toBe(400);
    }
    expect(await User.countDocuments({ email: 'eve@example.com' })).toBe(0);
  });

  it.each(OPERATOR_PAYLOADS)('course title as %s -> 400', async (_n, payload) => {
    const res = await admin.post('/api/courses').send({ title: payload, description: 'x' });
    expect(res.status).toBe(400);
  });

  it('operators in query strings are rejected', async () => {
    for (const qs of [
      'status[$ne]=enabled',
      'status[$regex]=.*',
      'page[$gt]=0',
      'limit[$lt]=99',
      '$where=1',
      '__proto__[x]=1',
    ]) {
      expect((await admin.get(`/api/courses?${qs}`)).status).toBe(400);
    }
  });

  it('operators in ids, enrollment and answer payloads are rejected', async () => {
    for (const id of [{ $ne: '' }, { $gt: '' }]) {
      expect((await student.post('/api/enrollments').send({ courseId: id })).status).toBe(400);
    }
    expect(await Enrollment.countDocuments()).toBe(0);

    await enroll(student, fx.courseId);
    const started = await student.post(`/api/tests/${fx.testId}/start`).send();
    const attemptId = started.body.data.attempt.id as string;
    const q = fx.questions[0]!;
    for (const body of [
      { questionId: { $ne: null }, selectedOptionId: q.options[0]!.id },
      { questionId: q.id, selectedOptionId: { $ne: null } },
    ]) {
      expect((await student.put(`/api/attempts/${attemptId}/answers`).send(body)).status).toBe(400);
    }
    const submit = await student
      .post(`/api/attempts/${attemptId}/submit`)
      .send({ answers: [{ questionId: { $ne: null }, selectedOptionId: { $ne: null } }] });
    expect(submit.status).toBe(400);
  });

  it('path parameters that are not ObjectIds are 400 (no CastError, no 500)', async () => {
    const bad = [
      'zzz',
      '%7B%22%24ne%22%3A1%7D',
      '..%2F..%2Fetc%2Fpasswd',
      '0'.repeat(23),
      '0'.repeat(25),
      "1'%20OR%20'1'='1",
    ];
    for (const id of bad) {
      expect((await admin.get(`/api/courses/${id}`)).status).toBe(400);
      expect((await admin.get(`/api/tests/${id}`)).status).toBe(400);
      expect((await student.get(`/api/attempts/${id}`)).status).toBe(400);
    }
  });

  it('defence in depth: sanitizeFilter stops an operator that reaches a query anyway', async () => {
    configureMongoose();
    let found: unknown = null;
    try {
      found = await User.findOne({ email: { $ne: 'nobody@example.com' } });
    } catch {
      // a cast error is also fine: the operator was not evaluated
    }
    expect(found).toBeNull();
  });
});

describe('prototype pollution and mass assignment', () => {
  it('__proto__ / constructor keys are rejected and Object.prototype is untouched', async () => {
    const payloads = [
      '{"name":"E","email":"e@example.com","password":"Passw0rd1","__proto__":{"isAdmin":true}}',
      '{"name":"E","email":"e@example.com","password":"Passw0rd1","constructor":{"prototype":{"isAdmin":true}}}',
    ];
    for (const raw of payloads) {
      const res = await request(app)
        .post('/api/auth/register')
        .set('Content-Type', 'application/json')
        .send(raw);
      expect(res.status).toBe(400);
    }
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(await User.countDocuments({ email: 'e@example.com' })).toBe(0);
  });

  it('cannot create an admin, or set status / createdBy, through the public API', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'E', email: 'e@example.com', password: 'Passw0rd1', role: 'admin' });
    expect(reg.status).toBe(400);
    const course = await admin
      .post('/api/courses')
      .send({ title: 'Sneaky', description: 'x', status: 'disabled', createdBy: NO_SUCH_ID });
    expect(course.status).toBe(400);
    expect(await Course.countDocuments({ title: 'Sneaky' })).toBe(0);
  });
});

describe('stored text is data, not markup', () => {
  it('a script tag in a title is stored verbatim and served as JSON with nosniff', async () => {
    const title = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const created = await admin
      .post('/api/courses')
      .send({ title, description: '"><svg onload=1>' });
    expect(created.status).toBe(201);
    expect(created.body.data.title).toBe(title);

    const list = await student.get('/api/courses');
    expect(list.headers['content-type']).toMatch(/application\/json/);
    expect(list.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('CSRF-style requests', () => {
  it('a form post (no JSON content type) to a mutating route is refused and does nothing', async () => {
    const forms = [
      ['application/x-www-form-urlencoded', `courseId=${fx.courseId}`],
      ['text/plain', JSON.stringify({ courseId: fx.courseId })],
      ['multipart/form-data; boundary=x', '--x--'],
    ] as const;
    for (const [type, body] of forms) {
      const res = await student.post('/api/enrollments').set('Content-Type', type).send(body);
      expect(res.status).toBe(400);
    }
    expect(await Enrollment.countDocuments()).toBe(0);
  });

  it('the login form post is refused too', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .type('form')
      .send({ email: 'admin@example.com', password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.headers['set-cookie']).toBeUndefined();
  });
});

describe('no response ever exposes a password hash', () => {
  it('across auth, course, enrollment and dashboard responses', async () => {
    await enroll(student, fx.courseId);
    await takeTest(student, fx, 2);
    const responses = [
      await student.get('/api/auth/me'),
      await admin.get('/api/auth/me'),
      await admin.get(`/api/courses/${fx.courseId}/enrollments`),
      await admin.get(`/api/tests/${fx.testId}/attempts`),
      await admin.get('/api/dashboard/admin'),
      await student.get('/api/dashboard/me'),
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'student@example.com', password: PASSWORD }),
    ];
    for (const res of responses) {
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    }
  });
});

describe('error handling', () => {
  it('an unsupported method on a real path is a JSON 404, not an HTML page', async () => {
    const res = await request(app).delete('/api/health');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('every error response uses the { error: { code, message } } shape', async () => {
    const responses = [
      await request(app).get('/api/nope'),
      await request(app).get('/api/auth/me'),
      await admin.get('/api/courses/zzz'),
      await student.post('/api/courses').send({}),
      await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{'),
    ];
    for (const res of responses) {
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error.code).toBe('string');
      expect(typeof res.body.error.message).toBe('string');
    }
  });
});
