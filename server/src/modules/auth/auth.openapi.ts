import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import { loginBodySchema, registerBodySchema, userDtoSchema } from './auth.dto.js';

const userResponse = z.object({ data: userDtoSchema });
const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });

registry.registerPath({
  method: 'post',
  path: '/api/auth/register',
  summary: 'Register a student account',
  description: 'Always creates a student. A `role` field is rejected with 400.',
  tags: ['Auth'],
  request: { body: { required: true, content: json(registerBodySchema) } },
  responses: {
    201: { description: 'Account created', content: json(userResponse) },
    400: errorResponse('Validation failed (including an unknown field such as `role`)'),
    409: errorResponse('Email is already registered'),
    429: errorResponse('Too many attempts'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/login',
  summary: 'Log in',
  description: 'Sets the httpOnly session cookie. Any wrong credential is a generic 401.',
  tags: ['Auth'],
  request: { body: { required: true, content: json(loginBodySchema) } },
  responses: {
    200: { description: 'Logged in; cookie set', content: json(userResponse) },
    400: errorResponse('Validation failed'),
    401: errorResponse('Invalid email or password'),
    429: errorResponse('Too many attempts'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/logout',
  summary: 'Log out',
  tags: ['Auth'],
  responses: { 204: { description: 'Cookie cleared' } },
});

registry.registerPath({
  method: 'get',
  path: '/api/auth/me',
  summary: 'The current user',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: {
    200: { description: 'The signed-in user', content: json(userResponse) },
    401: errorResponse('Not signed in'),
  },
});
