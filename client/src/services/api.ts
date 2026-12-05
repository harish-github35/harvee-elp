import createClient from 'openapi-fetch';

import type { paths } from '@/types/schema';

import { ApiError, type ApiErrorCode } from './errors';

/** Same-origin calls (Vite proxies /api in dev), so the httpOnly cookie travels automatically. */
export const api = createClient<paths>({ baseUrl: '', credentials: 'same-origin' });

type Envelope<T> = { data: T; meta?: unknown };
type Result<T> = { data?: T; error?: unknown; response: Response };

/** Returns `data` (and `meta`) from a success envelope, or throws ApiError. */
export async function unwrap<T>(
  call: Promise<Result<Envelope<T>>>,
): Promise<{ data: T; meta?: unknown }> {
  let result: Result<Envelope<T>>;
  try {
    result = await call;
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection.');
  }
  const { data, error, response } = result;
  if (error !== undefined || !response.ok || data === undefined) {
    const e = (error as { error?: { code?: ApiErrorCode; message?: string; details?: unknown } })
      ?.error;
    throw new ApiError(
      response.status,
      e?.code ?? 'INTERNAL_ERROR',
      e?.message ?? 'Something went wrong.',
      e?.details,
    );
  }
  return { data: data.data, meta: data.meta };
}

/** For 204 endpoints (delete): resolves on success, otherwise throws ApiError like `unwrap`. */
export async function expectNoContent(call: Promise<{ error?: unknown; response: Response }>) {
  let result: { error?: unknown; response: Response };
  try {
    result = await call;
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection.');
  }
  if (!result.response.ok) {
    const e = (
      result.error as { error?: { code?: ApiErrorCode; message?: string; details?: unknown } }
    )?.error;
    throw new ApiError(
      result.response.status,
      e?.code ?? 'INTERNAL_ERROR',
      e?.message ?? 'Something went wrong.',
      e?.details,
    );
  }
}
