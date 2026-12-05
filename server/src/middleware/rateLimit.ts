import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { sendError } from '../lib/respond.js';

function limiter(max: number, windowMs: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) =>
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests, try again later'),
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** Auth routes: 10 requests per 15 minutes per IP. */
export const authLimiter = (): RequestHandler => limiter(10, FIFTEEN_MINUTES);
/** Whole API: 300 requests per 15 minutes per IP. */
export const globalLimiter = (): RequestHandler => limiter(300, FIFTEEN_MINUTES);
