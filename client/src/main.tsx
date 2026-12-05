import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Toaster } from '@/components/ui/sonner';

import './index.css';
import { createAppRouter } from './router';
import { ApiError } from './services/errors';
import { queryKeys } from './services/queryKeys';

/**
 * Any API 401 after sign-in means the session ended (expired cookie, user removed):
 * clear `me` and go to the login page, coming back to the current path afterwards.
 * Skipped while signed out, so a wrong password on the login form stays on the form.
 */
function onUnauthenticated(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  if (!queryClient.getQueryData(queryKeys.auth.me)) return;
  const redirect = router.state.location.href;
  queryClient.clear();
  queryClient.setQueryData(queryKeys.auth.me, null);
  void router.navigate({ to: '/login', search: { redirect } });
}

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onUnauthenticated }),
  mutationCache: new MutationCache({ onError: onUnauthenticated }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // retry once, never on 4xx
      retry: (count, error) =>
        count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
    mutations: { retry: false },
  },
});
const router = createAppRouter(queryClient);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="top-center" richColors={false} closeButton />
    </QueryClientProvider>
  </StrictMode>,
);
