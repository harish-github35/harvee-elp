import { Router } from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/errors.js';
import { sendData } from '../src/lib/respond.js';
import { validate } from '../src/middleware/validate.js';

const itemSchema = z.strictObject({ title: z.string().min(1) });
const idParams = z.strictObject({ id: z.string().regex(/^\d+$/) });
const pageQuery = z.strictObject({ page: z.coerce.number().int().min(1).default(1) });

const app = createApp({
  extraRoutes: (a) => {
    const r = Router();
    r.post('/items', validate({ body: itemSchema }), (req, res) => {
      sendData(res, req.valid.body, undefined, 201);
    });
    r.get('/items/:id', validate({ params: idParams, query: pageQuery }), (req, res) => {
      sendData(res, { params: req.valid.params, query: req.valid.query }, { total: 1 });
    });
    r.get('/boom', () => {
      throw new Error('secret internal detail at /srv/app/db.ts');
    });
    r.get('/app-error', () => {
      throw AppError.forbidden();
    });
    r.get('/conflict', () => {
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    });
    r.get('/cast', () => {
      throw new mongoose.Error.CastError('ObjectId', 'nope', '_id');
    });
    a.use('/api/_test', r);
  },
});

describe('error contract', () => {
  it('malformed JSON gives 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/_test/items')
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('unknown route gives JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('an unexpected error gives 500 with no stack trace or internal detail', async () => {
    const res = await request(app).get('/api/_test/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/secret|\.ts|stack|at /);
  });

  it('unknown body keys give 400 with details', async () => {
    const res = await request(app).post('/api/_test/items').send({ title: 'x', role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0]).toMatchObject({ in: 'body' });
  });

  it('unknown query keys and bad params give 400', async () => {
    const q = await request(app).get('/api/_test/items/1?evil=1');
    expect(q.status).toBe(400);
    const p = await request(app).get('/api/_test/items/abc');
    expect(p.status).toBe(400);
  });

  it('valid input is parsed (query coerced) and wrapped in { data, meta }', async () => {
    const res = await request(app).get('/api/_test/items/7?page=2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: { params: { id: '7' }, query: { page: 2 } },
      meta: { total: 1 },
    });
    const created = await request(app).post('/api/_test/items').send({ title: 'ok' });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ data: { title: 'ok' } });
  });

  it('maps AppError, duplicate-key and CastError to the contract', async () => {
    const forbidden = await request(app).get('/api/_test/app-error');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    const dup = await request(app).get('/api/_test/conflict');
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    const cast = await request(app).get('/api/_test/cast');
    expect(cast.status).toBe(400);
    expect(cast.body.error.code).toBe('VALIDATION_ERROR');
  });
});
