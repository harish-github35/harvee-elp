import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Skeleton rows while a list or page loads. */
export function LoadingState({
  rows = 3,
  className,
  label = 'Loading',
}: {
  rows?: number;
  className?: string;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} className={cn('space-y-3', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-xl" />
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/** Nothing to show yet, with the next thing to do. */
export function EmptyState({
  title,
  message,
  action,
  icon,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border px-6 py-10 text-center">
      <span aria-hidden className="text-muted-foreground [&_svg]:size-10">
        {icon ?? <Inbox />}
      </span>
      <h3>{title}</h3>
      {message && <p className="max-w-md text-muted-foreground">{message}</p>}
      {action}
    </div>
  );
}

/** A failed load, with the server's message and a Retry button. */
export function ErrorState({
  message,
  onRetry,
  title = 'Something went wrong',
}: {
  message?: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border-2 border-destructive bg-error-surface px-6 py-8 text-center"
    >
      <AlertTriangle aria-hidden className="size-8 text-destructive" />
      <h3 className="text-destructive">{title}</h3>
      {message && <p className="text-destructive">{message}</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          <RotateCw aria-hidden /> Retry
        </Button>
      )}
    </div>
  );
}
