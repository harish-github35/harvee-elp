import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { generateOpenApiDocument } from '../src/docs/openapi.js';

describe('OpenAPI and docs', () => {
  it('generates a document that includes /api/health and the error schema', () => {
    const doc = generateOpenApiDocument();
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.paths?.['/api/health']).toBeDefined();
    expect(doc.components?.schemas?.ErrorResponse).toBeDefined();
  });

  it('serves Scalar at /api/docs and the spec when docs are on', async () => {
    const app = createApp({ docs: true });
    const page = await request(app).get('/api/docs');
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toMatch(/html/);
    const spec = await request(app).get('/api/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.paths['/api/health']).toBeDefined();
  });

  it('does not serve docs when they are off (production)', async () => {
    const res = await request(createApp()).get('/api/docs');
    expect(res.status).toBe(404);
  });
});

describe('OpenAPI auth entries', () => {
  it('documents the four auth routes and the cookie scheme', () => {
    const doc = generateOpenApiDocument();
    for (const p of ['/api/auth/register', '/api/auth/login', '/api/auth/logout', '/api/auth/me']) {
      expect(doc.paths?.[p]).toBeDefined();
    }
    expect(doc.components?.securitySchemes?.cookieAuth).toBeDefined();
  });
});
