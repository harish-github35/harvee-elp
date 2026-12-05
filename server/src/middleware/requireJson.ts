import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Mutating requests that carry a body must be JSON (part of the CSRF defence, with SameSite). */
export const requireJson: RequestHandler = (req, _res, next) => {
  const hasBody =
    Number(req.headers['content-length'] ?? 0) > 0 || 'transfer-encoding' in req.headers;
  if (MUTATING.has(req.method) && hasBody && !req.is('application/json')) {
    return next(AppError.validation('Content-Type must be application/json'));
  }
  next();
};
