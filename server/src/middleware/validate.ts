import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType, z } from 'zod';
import { AppError } from '../lib/errors.js';

interface Schemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export interface Validated {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Parsed output of `validate()`. Handlers read from here, never from raw req.body/params/query. */
    valid: Validated;
  }
}

/**
 * Validates body, params and query with Zod. Use `z.strictObject` so unknown keys give 400.
 * Express 5 makes `req.query` read-only, so parsed values go to `req.valid`.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const valid: Validated = {};
    const issues: { in: string; path: string; message: string }[] = [];

    for (const part of ['body', 'params', 'query'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) {
        valid[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ in: part, path: issue.path.join('.'), message: issue.message });
        }
      }
    }

    if (issues.length > 0) return next(AppError.validation('Validation failed', issues));
    req.valid = valid;
    next();
  };
}

export type Infer<T extends ZodType> = z.infer<T>;
