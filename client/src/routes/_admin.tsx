import { createFileRoute, redirect } from '@tanstack/react-router';

import { RouteError } from '@/components/common/RouteError';
import { AppShell } from '@/components/layout/AppShell';
import { adminNav } from '@/components/layout/nav';

export const Route = createFileRoute('/_admin')({
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ to: '/login', search: { redirect: location.href } });
    if (context.user.role !== 'admin') throw redirect({ to: '/' });
    return { user: context.user };
  },
  component: () => <AppShell items={adminNav} />,
  errorComponent: RouteError,
});
