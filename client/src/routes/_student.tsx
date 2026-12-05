import { createFileRoute, redirect } from '@tanstack/react-router';

import { RouteError } from '@/components/common/RouteError';
import { AppShell } from '@/components/layout/AppShell';
import { studentNav } from '@/components/layout/nav';

export const Route = createFileRoute('/_student')({
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ to: '/login', search: { redirect: location.href } });
    if (context.user.role !== 'student') throw redirect({ to: '/admin' });
    return { user: context.user };
  },
  component: () => <AppShell items={studentNav} />,
  errorComponent: RouteError,
});
