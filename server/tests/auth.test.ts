import { Router } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getEnv } from '../src/config/env.js';
import { sendData } from '../src/lib/respond.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { hashPassword, bcryptCost, BCRYPT_COST_PRODUCTION } from '../src/modules/auth/password.js';
import { authCookieOptions } from '../src/modules/auth/token.js';
import { User } from '../src/modules/auth/user.model.js';
import { clearCollections, useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp({
  extraRoutes: (a) => {
    const r = Router();
    r.get('/admin-only', requireAuth, requireRole('admin'), (_req, res) =>
      sendData(res, { ok: true }),
    );
    a.use('/api/_test', r);
  },
});

const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'Passw0rdOK' };

async function createUser(role: 'admin' | 'student', email: string, password = 'Passw0rdOK') {
  return User.create({
    name: 'Test',
    email,
    passwordHash: await hashPassword(password),
    role,
  });
}

async function loginAgent(email: string, password = 'Passw0rdOK') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

beforeEach(clearCollections);

describe('POST /api/auth/register', () => {
  it('creates a student and returns the allow-listed user (no hash, no password)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: '  Asha@Example.COM ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'student',
    });
    expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('stores a bcrypt hash and never the password; passwordHash is not selected by default', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const plain = await User.findOne({ email: valid.email });
    expect(plain?.passwordHash).toBeUndefined();
    const withHash = await User.findOne({ email: valid.email }).select('+passwordHash');
    expect(withHash?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(withHash?.passwordHash).not.toContain(valid.password);
  });

  it('a duplicate email (any case) gives 409 and leaves one row', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    expect(await User.countDocuments()).toBe(1);
  });

  it('two registrations at once leave exactly one user', async () => {
    const results = await Promise.all([
      request(app).post('/api/auth/register').send(valid),
      request(app).post('/api/auth/register').send(valid),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await User.countDocuments()).toBe(1);
  });

  it('a `role` in the body gives 400 and creates nothing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await User.countDocuments()).toBe(0);
  });

  it.each([
    ['too short', 'Ab1'],
    ['no digit', 'Passwordonly'],
    ['no letter', '1234567890'],
    ['over 72 characters', 'a1'.repeat(37)],
    ['over 72 bytes (multi-byte)', 'é1'.repeat(30) + 'abcd'],
  ])('rejects a password that is %s', async (_label, password) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, password });
    expect(res.status).toBe(400);
  });

  it('accepts a password of exactly 72 characters', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, password: 'a1'.repeat(36) });
    expect(res.status).toBe(201);
  });

  it('rejects a bad email, empty name and unknown keys', async () => {
    for (const bad of [{ email: 'nope' }, { name: '  ' }, { extra: 1 }]) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...valid, ...bad });
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /api/auth/login', () => {
  it('logs in and sets an httpOnly, SameSite=Strict cookie', async () => {
    await createUser('student', 'a@example.com');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'A@example.com', password: 'Passw0rdOK' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'a@example.com', role: 'student' });
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0]!;
    expect(cookie).toMatch(/^token=[^;]+/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=\d+|Expires=/i);
    expect(cookie).not.toMatch(/Secure/i); // not production
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('cookie is Secure in production and has no max-age when clearing', () => {
    expect(authCookieOptions(true, 1000)).toMatchObject({
      httpOnly: true,
      sameSite: 'strict',
      secure: true,
      maxAge: 1000,
    });
    expect(authCookieOptions(false).secure).toBe(false);
    expect(authCookieOptions(false)).not.toHaveProperty('maxAge');
  });

  it('wrong password and unknown email give the identical generic 401', async () => {
    await createUser('student', 'a@example.com');
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'WrongPass1' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'WrongPass1' });
    const malformed = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'x' });
    for (const res of [wrong, unknown, malformed]) {
      expect(res.status).toBe(401);
      expect(res.headers['set-cookie']).toBeUndefined();
    }
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body).toEqual(malformed.body);
    expect(wrong.body.error).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Invalid email or password',
    });
  });

  it('a NoSQL operator in the email does not match any user', async () => {
    await createUser('student', 'a@example.com');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: 'Passw0rdOK' });
    expect(res.status).toBe(400); // not a string
  });
});

describe('GET /api/auth/me', () => {
  it('returns the user with a valid cookie', async () => {
    await createUser('admin', 'boss@example.com');
    const agent = await loginAgent('boss@example.com');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'boss@example.com', role: 'admin' });
  });

  it('401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('401 for garbage, wrongly signed, expired, alg=none and deleted-user tokens', async () => {
    const user = await createUser('student', 'a@example.com');
    const id = user.id as string;
    const secret = getEnv().JWT_SECRET;
    const tokens = [
      'garbage',
      jwt.sign({}, 'a-different-secret-that-is-long-enough-xx', {
        subject: id,
        algorithm: 'HS256',
      }),
      jwt.sign({}, secret, { subject: id, algorithm: 'HS256', expiresIn: -10 }),
      jwt.sign({}, '', { subject: id, algorithm: 'none' }),
      jwt.sign({}, secret, {
        subject: new mongoose.Types.ObjectId().toString(),
        algorithm: 'HS256',
      }),
      jwt.sign({}, secret, { subject: 'not-an-object-id', algorithm: 'HS256' }),
      jwt.sign({}, secret, { algorithm: 'HS256' }), // no subject
    ];
    for (const token of tokens) {
      const res = await request(app).get('/api/auth/me').set('Cookie', `token=${token}`);
      expect(res.status).toBe(401);
    }
    // sanity: a good token for the same user works
    const good = jwt.sign({}, secret, { subject: id, algorithm: 'HS256' });
    expect((await request(app).get('/api/auth/me').set('Cookie', `token=${good}`)).status).toBe(
      200,
    );
  });

  it('a token stops working once its user is deleted', async () => {
    const user = await createUser('student', 'a@example.com');
    const agent = await loginAgent('a@example.com');
    await User.deleteOne({ _id: user._id });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('reflects a role change immediately (user is loaded from the database)', async () => {
    const user = await createUser('student', 'a@example.com');
    const agent = await loginAgent('a@example.com');
    await User.updateOne({ _id: user._id }, { role: 'admin' });
    expect((await agent.get('/api/auth/me')).body.data.role).toBe('admin');
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie so /me is 401 again', async () => {
    await createUser('student', 'a@example.com');
    const agent = await loginAgent('a@example.com');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect((out.headers['set-cookie'] as unknown as string[])[0]).toMatch(/token=;.*Expires=/i);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('is fine when not logged in', async () => {
    expect((await request(app).post('/api/auth/logout')).status).toBe(204);
  });
});

describe('requireRole', () => {
  it('anonymous 401, student 403, admin 200', async () => {
    await createUser('student', 's@example.com');
    await createUser('admin', 'a@example.com');
    expect((await request(app).get('/api/_test/admin-only')).status).toBe(401);
    const student = await loginAgent('s@example.com');
    const forbidden = await student.get('/api/_test/admin-only');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    const admin = await loginAgent('a@example.com');
    expect((await admin.get('/api/_test/admin-only')).status).toBe(200);
  });
});

describe('password hashing', () => {
  it('uses bcrypt cost 12 outside tests', () => {
    expect(BCRYPT_COST_PRODUCTION).toBe(12);
    expect(bcryptCost('production')).toBe(12);
    expect(bcryptCost('development')).toBe(12);
  });
});
