import { CircleAlert } from 'lucide-react';

/** Form-level error (anything that could not be placed on a field). */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border-2 border-destructive bg-error-surface px-3 py-2 text-sm font-semibold text-destructive"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
