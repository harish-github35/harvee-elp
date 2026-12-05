import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Trophy } from 'lucide-react';
import { z } from 'zod';

import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { ResultRow } from '@/components/tests/ResultRow';
import { buttonVariants } from '@/components/ui/button';
import { myResultsQuery } from '@/hooks/useStudent';

export const Route = createFileRoute('/_student/results/')({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).catch(1).default(1) }),
  head: () => ({ meta: [{ title: 'Results · Harvee' }] }),
  component: ResultsPage,
});

function ResultsPage() {
  const { page } = Route.useSearch();
  const results = useQuery(myResultsQuery(page));
  return (
    <>
      <PageHeader
        title="Results"
        description="Every test you have submitted. Open one to review your answers."
      />
      {results.isPending ? (
        <LoadingState rows={4} label="Loading results" />
      ) : results.isError ? (
        <ErrorState message={results.error.message} onRetry={() => void results.refetch()} />
      ) : results.data.items.length === 0 ? (
        <EmptyState
          icon={<Trophy />}
          title="No results yet"
          message="Your scores appear here after you submit a test."
          action={
            <Link to="/tests" className={buttonVariants()}>
              Go to tests
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <ul className="space-y-3">
            {results.data.items.map((r) => (
              <ResultRow key={r.attemptId} result={r} />
            ))}
          </ul>
          <Pagination meta={results.data.meta} />
        </div>
      )}
    </>
  );
}
