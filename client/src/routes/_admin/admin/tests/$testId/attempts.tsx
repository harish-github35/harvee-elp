import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, Clock, Users, Zap } from 'lucide-react';
import { z } from 'zod';

import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { adminTestQuery, testAttemptsQuery } from '@/hooks/useAdmin';
import { formatDateTime, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/_admin/admin/tests/$testId/attempts')({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).catch(1).default(1),
    status: z.enum(['in_progress', 'submitted']).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Attempts · Admin · Harvee' }] }),
  component: AttemptsPage,
});

const FILTERS = [
  { label: 'All', value: undefined },
  { label: 'Submitted', value: 'submitted' },
  { label: 'In progress', value: 'in_progress' },
] as const;

function AttemptsPage() {
  const { testId } = Route.useParams();
  const { page, status } = Route.useSearch();
  const test = useQuery(adminTestQuery(testId));
  const attempts = useQuery(testAttemptsQuery(testId, page, status));

  return (
    <>
      <Link
        to="/admin/tests/$testId"
        params={{ testId }}
        className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary-strong hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> Back to test
      </Link>
      <PageHeader
        title="Attempts"
        description={
          test.data ? `${test.data.title}: every student's attempt and score.` : undefined
        }
      />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const isActive = status === f.value;
          return (
            <Link
              key={f.label}
              to="/admin/tests/$testId/attempts"
              params={{ testId }}
              search={{ page: 1, status: f.value }}
              aria-current={isActive ? 'true' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-bold transition-colors duration-150',
                isActive
                  ? 'border-primary bg-success-surface text-primary-strong'
                  : 'border-border hover:bg-muted',
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {attempts.isPending ? (
        <LoadingState rows={4} label="Loading attempts" className="[&>div]:h-14" />
      ) : attempts.isError ? (
        <ErrorState message={attempts.error.message} onRetry={() => void attempts.refetch()} />
      ) : attempts.data.items.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="No attempts yet"
          message="Attempts appear here once students start this test."
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border-2 border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Started</TableHead>
                  <TableHead className="hidden md:table-cell">Submitted</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attempts.data.items.map((a) => (
                  <TableRow key={a.attemptId}>
                    <TableCell>
                      <p className="font-bold">{a.student.name}</p>
                      <p className="text-sm text-muted-foreground">{a.student.email}</p>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex flex-col gap-1">
                        {a.status === 'submitted' ? (
                          <span className="inline-flex items-center gap-1 text-sm font-bold text-success">
                            <CheckCircle2 aria-hidden className="size-4" /> Submitted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-sm font-bold">
                            <Clock aria-hidden className="size-4" /> In progress
                          </span>
                        )}
                        {a.autoSubmitted && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-info">
                            <Zap aria-hidden className="size-3.5" /> Auto-submitted
                          </span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatDateTime(a.startedAt)}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {a.submittedAt ? formatDateTime(a.submittedAt) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {a.status === 'submitted' ? (
                        <>
                          <span className="block font-extrabold">
                            {formatPercent(a.percentage)}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {a.score} / {a.total}
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination meta={attempts.data.meta} />
        </div>
      )}
    </>
  );
}
