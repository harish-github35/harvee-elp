import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { GraduationCap } from 'lucide-react';

import { homeFor } from '@/lib/redirect';

/** Public pages: a signed-in user goes to their home instead. */
export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ context }) => {
    if (context.user) throw redirect({ to: homeFor(context.user) });
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-muted px-4 py-10">
      <p className="mb-6 flex items-center gap-2 text-2xl font-extrabold text-primary-strong">
        <GraduationCap aria-hidden className="size-8" /> Harvee
      </p>
      <div className="w-full max-w-md rounded-2xl border-2 border-border bg-background p-6 sm:p-8">
        <Outlet />
      </div>
    </main>
  );
}
