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

  it('exempts autosave from the global limit, but not other routes', async () => {
    const app = createApp({ rateLimit: true });
    const id = '0123456789abcdef01234567';
    // Past the 300 limit: unauthenticated, so 401 every time, never 429.
    for (let i = 0; i < 310; i++) {
      const res = await request(app).put(`/api/attempts/${id}/answers`).send({});
      expect(res.status).toBe(401);
    }
    // The same client is not blocked elsewhere, because autosave did not use up the budget...
    expect((await request(app).get('/api/health')).status).toBe(200);
    // ...while an ordinary route is still limited.
    let last = 200;
    for (let i = 0; i < 305; i++) last = (await request(app).get('/api/health')).status;
    expect(last).toBe(429);
  });

  it('keys the limiter on X-Forwarded-For only when TRUST_PROXY says a proxy is there', async () => {
    const login = (app: ReturnType<typeof createApp>, ip: string) =>
      request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({});

    // TRUST_PROXY=1: each forwarded client IP has its own counter.
    const behindProxy = createApp({ rateLimit: true, trustProxy: 1 });
    for (let i = 0; i < 10; i++) expect((await login(behindProxy, '203.0.113.1')).status).toBe(400);
    expect((await login(behindProxy, '203.0.113.1')).status).toBe(429);
    expect((await login(behindProxy, '203.0.113.2')).status).toBe(400);

    // TRUST_PROXY=0 (default): the header is ignored, so a spoofed IP cannot dodge the limit.
    const direct = createApp({ rateLimit: true });
    for (let i = 0; i < 10; i++)
      expect((await login(direct, `203.0.113.${i + 10}`)).status).toBe(400);
    expect((await login(direct, '203.0.113.99')).status).toBe(429);
  });

  it('does not rate limit when the option is off (the default)', async () => {
    const app = createApp();
    for (let i = 0; i < 15; i++) {
      expect((await request(app).get('/api/health')).status).toBe(200);
    }
  });
});
