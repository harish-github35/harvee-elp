import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../src/modules/auth/auth.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { clearCollections, useTestDb } from './helpers/db.js';

useTestDb();
beforeEach(clearCollections);

const input = { name: 'Admin', email: 'Admin@Example.com', password: 'Admin12345' };

describe('seedAdmin', () => {
  it('creates one admin who can log in', async () => {
    expect(await seedAdmin(input)).toBe('created');
    const admin = await User.findOne({ role: 'admin' });
    expect(admin?.email).toBe('admin@example.com');
    const res = await request(createApp())
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin12345' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('admin');
  });

  it('running it twice leaves exactly one admin', async () => {
    expect(await seedAdmin(input)).toBe('created');
    expect(await seedAdmin(input)).toBe('exists');
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
  });

  it('does not create a second admin even if the seed email changes', async () => {
    await seedAdmin(input);
    expect(await seedAdmin({ ...input, email: 'other@example.com' })).toBe('exists');
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
  });

  it('there is no public way to become an admin', async () => {
    const res = await request(createApp())
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'Passw0rd1', role: 'admin' });
    expect(res.status).toBe(400);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });
});
