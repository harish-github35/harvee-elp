import type { Response } from 'express';

export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Success envelope: `{ data, meta? }`. */
export function sendData<T>(
  res: Response,
  data: T,
  meta?: Record<string, unknown>,
  status = 200,
): void {
  res.status(status).json(meta ? { data, meta } : { data });
}

/** Error envelope: `{ error: { code, message, details? } }`. */
export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const body: ErrorBody = { error: { code, message } };
  if (details !== undefined) body.error.details = details;
  res.status(status).json(body);
}
