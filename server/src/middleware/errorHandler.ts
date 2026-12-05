import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { sendError } from '../lib/respond.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, 'NOT_FOUND', `Route not found: ${req.method} ${req.path}`);
};

interface HandlerOptions {
  /** Log unexpected errors server-side (never sent to the client). */
  log?: boolean;
}

function isMongoDuplicate(
  err: unknown,
): err is { code: number; keyValue?: Record<string, unknown> } {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

function bodyParserStatus(err: unknown): { type: string } | null {
  if (typeof err !== 'object' || err === null) return null;
  const e = err as { type?: unknown; status?: unknown };
  return typeof e.type === 'string' && typeof e.status === 'number' ? { type: e.type } : null;
}

/** The single place where errors become responses. A 500 never leaks a stack trace. */
export function createErrorHandler({ log = false }: HandlerOptions = {}): ErrorRequestHandler {
  return (err, _req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof AppError) {
      return sendError(res, err.status, err.code, err.message, err.details);
    }
    if (err instanceof ZodError) {
      const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
    }
    if (err instanceof mongoose.Error.CastError) {
      return sendError(res, 400, 'VALIDATION_ERROR', `Invalid value for ${err.path}`);
    }
    if (err instanceof mongoose.Error.ValidationError) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed');
    }
    if (isMongoDuplicate(err)) {
      return sendError(res, 409, 'CONFLICT', 'Resource already exists');
    }

    const parserError = bodyParserStatus(err);
    if (parserError?.type === 'entity.parse.failed') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON body');
    }
    if (parserError?.type === 'entity.too.large') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Request body too large');
    }
    if (parserError) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid request body');
    }

    if (log) console.error(err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong');
  };
}
