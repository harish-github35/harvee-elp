import { z } from './zod.js';

/** A 24-character hex Mongo ObjectId, as a string. Anything else is a 400, never a CastError 500. */
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const idParamsSchema = z.strictObject({ id: objectIdSchema });

export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

/** Only http and https. Rejects `javascript:`, `data:`, `ftp:` and hostless URLs. */
function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export const httpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isHttpUrl, 'Must be an http or https URL');
