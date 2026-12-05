import type { Express } from 'express';
import request from 'supertest';
import { expect } from 'vitest';
import { hashPassword } from '../../src/modules/auth/password.js';
import { User, type Role } from '../../src/modules/auth/user.model.js';

export const PASSWORD = 'Passw0rdOK';

export async function createUser(role: Role, email: string) {
  return User.create({
    name: role === 'admin' ? 'Admin' : 'Student',
    email,
    passwordHash: await hashPassword(PASSWORD),
    role,
  });
}

/** An agent that holds the login cookie for `email`. */
export async function loginAgent(app: Express, email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}
