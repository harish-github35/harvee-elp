import { Router } from 'express';
import { authLimiter } from '../../middleware/rateLimit.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { loginBodySchema, registerBodySchema } from './auth.dto.js';
import * as controller from './auth.controller.js';

export function createAuthRouter({ rateLimit }: { rateLimit: boolean }): Router {
  const router = Router();
  // One shared counter for login + register: 10 attempts per 15 minutes per IP.
  // /me and /logout are not limited here: the client calls /me on every page load.
  const guard = rateLimit ? [authLimiter()] : [];

  router.post('/register', ...guard, validate({ body: registerBodySchema }), controller.register);
  router.post('/login', ...guard, validate({ body: loginBodySchema }), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  return router;
}
