import { createFileRoute } from '@tanstack/react-router';

import { useUser } from '@/hooks/useAuth';

export const Route = createFileRoute('/_student/')({ component: StudentHome });

function StudentHome() {
  const user = useUser();
  return (
    <div className="space-y-2">
      <h1>Welcome, {user.name}</h1>
      <p className="text-muted-foreground">Your dashboard is coming in the next step.</p>
    </div>
  );
}
