import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { generateOpenApiDocument } from '../src/docs/openapi.js';
import { createUser, loginAgent } from './helpers/auth.js';
import { useTestDb } from './helpers/db.js';

useTestDb();

const app = createApp();
const NO_SUCH_ID = '64b64b64b64b64b64b64b64b';

type Access = 'public' | 'any-user' | 'admin' | 'student';

/**
 * Every operation in the API and who may call it. The first test fails if the OpenAPI document
 * has an operation that is missing here (a new route nobody classified) or if this table lists
 * one that no longer exists. Add new routes here when you add them.
 */
const ACCESS: Record<string, Access> = {
  'GET /api/health': 'public',
  'POST /api/auth/register': 'public',
  'POST /api/auth/login': 'public',
  'POST /api/auth/logout': 'public',
  'GET /api/auth/me': 'any-user',

  'GET /api/courses': 'any-user',
  'GET /api/courses/{id}': 'any-user',
  'POST /api/courses': 'admin',
  'PATCH /api/courses/{id}': 'admin',
  'PATCH /api/courses/{id}/status': 'admin',
  'DELETE /api/courses/{id}': 'admin',
  'GET /api/courses/{id}/enrollments': 'admin',

  'POST /api/courses/{id}/tests': 'admin',
  'GET /api/courses/{id}/tests': 'admin',
  'GET /api/tests/{id}': 'admin',
  'PATCH /api/tests/{id}': 'admin',
  'PATCH /api/tests/{id}/active': 'admin',
  'DELETE /api/tests/{id}': 'admin',
  'POST /api/tests/{id}/questions': 'admin',
  'PUT /api/tests/{id}/questions/{questionId}': 'admin',
  'DELETE /api/tests/{id}/questions/{questionId}': 'admin',
  'GET /api/tests/{id}/attempts': 'admin',
  'GET /api/dashboard/admin': 'admin',

  'POST /api/enrollments': 'student',
  'GET /api/enrollments/me': 'student',
  'GET /api/tests': 'student',
  'POST /api/tests/{id}/start': 'student',
  'PUT /api/attempts/{id}/answers': 'student',
  'POST /api/attempts/{id}/submit': 'student',
  'GET /api/attempts/me': 'student',
  'GET /api/attempts/{id}': 'student',
  'GET /api/dashboard/me': 'student',
};

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

function documentedOperations(): string[] {
  const doc = generateOpenApiDocument();
  const ops: string[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      if ((item as Record<string, unknown>)[method]) ops.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return ops;
}

type Caller = Record<string, (path: string) => request.Test>;
const call = (agent: unknown, key: string): request.Test => {
  const [method, template] = key.split(' ') as [string, string];
  const path = template.replace(/\{\w+\}/g, NO_SUCH_ID);
  return (agent as Caller)[method.toLowerCase()]!(path).send({});
};

type Agent = Awaited<ReturnType<typeof loginAgent>>;
let admin: Agent;
let student: Agent;

beforeAll(async () => {
  await createUser('admin', 'admin@example.com');
  await createUser('student', 'student@example.com');
  admin = await loginAgent(app, 'admin@example.com');
  student = await loginAgent(app, 'student@example.com');
});

describe('the access table covers the whole API', () => {
  it('lists exactly the operations in the OpenAPI document', () => {
    expect(Object.keys(ACCESS).sort()).toEqual(documentedOperations().sort());
  });
});

const entries = Object.entries(ACCESS);
const protectedEntries = entries.filter(([, a]) => a !== 'public');

describe('anonymous requests', () => {
  it.each(protectedEntries)('%s -> 401 UNAUTHENTICATED', async (key) => {
    const res = await call(request(app), key);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each(entries.filter(([, a]) => a === 'public'))(
    '%s is reachable without a login',
    async (key) => {
      const res = await call(request(app), key);
      expect([401, 403]).not.toContain(res.status);
    },
  );
});

describe('a student', () => {
  const adminOnly = entries.filter(([, a]) => a === 'admin');
  const allowed = entries.filter(([, a]) => a === 'student' || a === 'any-user');

  it.each(adminOnly)('%s -> 403 FORBIDDEN', async (key) => {
    const res = await call(student, key);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it.each(allowed)('%s is not blocked by the role check', async (key) => {
    const res = await call(student, key);
    expect([401, 403]).not.toContain(res.status);
  });
});

describe('an admin', () => {
  const studentOnly = entries.filter(([, a]) => a === 'student');
  const allowed = entries.filter(([, a]) => a === 'admin' || a === 'any-user');

  it.each(studentOnly)('%s -> 403 FORBIDDEN', async (key) => {
    const res = await call(admin, key);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it.each(allowed)('%s is not blocked by the role check', async (key) => {
    const res = await call(admin, key);
    expect([401, 403]).not.toContain(res.status);
  });
});
