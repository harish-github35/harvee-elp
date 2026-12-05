import { createFileRoute } from '@tanstack/react-router';

import { useUser } from '@/hooks/useAuth';

export const Route = createFileRoute('/_admin/admin/')({ component: AdminHome });

function AdminHome() {
  const user = useUser();
  return (
    <div className="space-y-2">
      <h1>Admin dashboard</h1>
      <p className="text-muted-foreground">Signed in as {user.name}.</p>
    </div>
  );
}
