import { createRootRouteWithContext, HeadContent, Outlet } from '@tanstack/react-router';

import { NotFound } from '@/components/common/NotFound';
import { RouteError } from '@/components/common/RouteError';
import { meQuery } from '@/hooks/useAuth';
import type { RouterContext } from '@/router';

export const Route = createRootRouteWithContext<RouterContext>()({
  // Restores the session from the cookie: a 401 resolves to null (signed out).
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(meQuery);
    return { user };
  },
  component: () => (
    <>
      <HeadContent />
      <Outlet />
    </>
  ),
  notFoundComponent: NotFound,
  errorComponent: RouteError,
});
