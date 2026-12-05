import { type ErrorComponentProps, useRouter } from '@tanstack/react-router';

import { ErrorState } from './states';

/** errorComponent for the layouts: shows the server's message and retries the route's loaders. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-xl py-8">
      <ErrorState
        message={error instanceof Error ? error.message : 'Unexpected error.'}
        onRetry={() => {
          reset();
          void router.invalidate();
        }}
      />
    </div>
  );
}
