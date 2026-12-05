import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { configureMongoose } from '../src/lib/db.js';

describe('security base', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('rejects a JSON body over 100kb', async () => {
    const big = { title: 'x'.repeat(120 * 1024) };
    const res = await request(createApp()).post('/api/health').send(big);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a non-JSON body on a mutating route', async () => {
    const res = await request(createApp())
      .post('/api/health')
      .set('Content-Type', 'text/plain')
      .send('hello');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enables mongoose sanitizeFilter', () => {
    configureMongoose();
    expect(mongoose.get('sanitizeFilter')).toBe(true);
  });

  it('rate limits login after 10 requests and answers 429 RATE_LIMITED', async () => {
    const app = createApp({ rateLimit: true });
    // An invalid body is rejected before touching the database, but still counts.
    for (let i = 0; i < 10; i++) {
      expect((await request(app).post('/api/auth/login').send({})).status).toBe(400);
    }
    const blocked = await request(app).post('/api/auth/login').send({});
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('does not count /api/auth/me against the login limit', async () => {
    const app = createApp({ rateLimit: true });
    for (let i = 0; i < 15; i++) {
      expect((await request(app).get('/api/auth/me')).status).toBe(401);
    }
  });

  it('does not rate limit when the option is off (the default)', async () => {
    const app = createApp();
    for (let i = 0; i < 15; i++) {
      expect((await request(app).get('/api/health')).status).toBe(200);
    }
  });
});
