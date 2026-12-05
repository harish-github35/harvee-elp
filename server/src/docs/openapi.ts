import {
  OpenApiGeneratorV31,
  OpenAPIRegistry,
  type RouteConfig,
} from '@asteasolutions/zod-to-openapi';
import { z } from '../lib/zod.js';

export const registry = new OpenAPIRegistry();

export const ErrorResponseSchema = registry.register(
  'ErrorResponse',
  z.object({
    error: z.object({
      code: z.enum([
        'VALIDATION_ERROR',
        'UNAUTHENTICATED',
        'FORBIDDEN',
        'NOT_FOUND',
        'CONFLICT',
        'RATE_LIMITED',
        'INTERNAL_ERROR',
      ]),
      message: z.string(),
      details: z.unknown().optional(),
    }),
  }),
);

/** Shared error responses. Spread into a route's `responses` and add the ones that apply. */
export function errorResponse(description: string): RouteConfig['responses'][string] {
  return {
    description,
    content: { 'application/json': { schema: ErrorResponseSchema } },
  };
}

const HealthResponseSchema = registry.register(
  'HealthResponse',
  z.object({ data: z.object({ status: z.literal('ok') }) }),
);

registry.registerPath({
  method: 'get',
  path: '/api/health',
  summary: 'Health check',
  tags: ['System'],
  responses: {
    200: {
      description: 'The server is running',
      content: { 'application/json': { schema: HealthResponseSchema } },
    },
  },
});

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Harvee E-learning API',
      version: '0.1.0',
      description:
        'Success responses are `{ data, meta? }`. Errors are `{ error: { code, message, details? } }`. Auth uses an httpOnly cookie.',
    },
    servers: [{ url: 'http://localhost:5000' }],
  });
}
