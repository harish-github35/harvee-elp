import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { CheckCircle2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getHealth } from '@/services/health';
import { queryKeys } from '@/services/queryKeys';

// Temporary scaffold page (replaced in step 12/13).
export const Route = createFileRoute('/')({ component: ScaffoldPage });

function ScaffoldPage() {
  const health = useQuery({ queryKey: queryKeys.health, queryFn: getHealth });

  return (
    <main className="mx-auto max-w-xl space-y-6 p-8">
      <h1>Harvee ELP</h1>
      <section className="space-y-3 rounded-xl border-2 border-border p-5">
        <h2 className="label-caps text-muted-foreground">API health (via /api proxy)</h2>
        {health.isPending && <p>Checking…</p>}
        {health.isError && (
          <p role="alert" className="flex items-center gap-2 text-destructive">
            <XCircle className="size-5" /> {health.error.message}
          </p>
        )}
        {health.isSuccess && (
          <p className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5" /> Server says: {JSON.stringify(health.data)}
          </p>
        )}
        <Button variant="secondary" onClick={() => void health.refetch()}>
          Retry
        </Button>
      </section>
      <div className="flex flex-wrap gap-3">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="ghost">Ghost</Button>
        <Button disabled>Disabled</Button>
      </div>
    </main>
  );
}
