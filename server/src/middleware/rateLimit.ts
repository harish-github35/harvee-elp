import type { Request, RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { sendError } from '../lib/respond.js';

function limiter(max: number, windowMs: number, skip?: (req: Request) => boolean): RequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    ...(skip ? { skip } : {}),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) =>
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests, try again later'),
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** Autosave: `PUT /api/attempts/:id/answers`. Mounted under /api, so `req.path` has no prefix. */
const isAutosave = (req: Request): boolean =>
  req.method === 'PUT' && /^\/attempts\/[^/]+\/answers\/?$/.test(req.path);

/** Auth routes: 10 requests per 15 minutes per IP. */
export const authLimiter = (): RequestHandler => limiter(10, FIFTEEN_MINUTES);
/**
 * Whole API: 300 requests per 15 minutes per IP. Autosave is exempt: it is frequent by design,
 * and a 429 mid-exam would silently lose answers. It is still authenticated, validated and
 * deadline-checked.
 */
export const globalLimiter = (): RequestHandler => limiter(300, FIFTEEN_MINUTES, isAutosave);
