import { OpenAPIRegistry, type RouteConfig } from '@asteasolutions/zod-to-openapi';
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

registry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'token',
  description: 'httpOnly session cookie set by POST /api/auth/login',
});
