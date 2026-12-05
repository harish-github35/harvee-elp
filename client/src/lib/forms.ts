import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { ApiError } from '@/services/errors';

type Detail = { path?: unknown; message?: unknown };

/**
 * Maps a server VALIDATION_ERROR's details onto form fields with `setError`.
 * Returns the message to show as a form-level alert when nothing could be placed on a field
 * (or for any other error), otherwise `null`.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    let placed = 0;
    for (const d of error.details as Detail[]) {
      if (typeof d.path !== 'string' || typeof d.message !== 'string') continue;
      const path = d.path.replace(/^body\./, '') as Path<T>;
      const field = fields.find((f) => path === f || path.startsWith(`${f}.`));
      if (field) {
        setError(path, { type: 'server', message: d.message });
        placed++;
      }
    }
    if (placed > 0) return null;
  }
  return error.message;
}
