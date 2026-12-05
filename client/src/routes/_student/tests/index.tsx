import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ClipboardList, Eye, Play, RotateCcw, Timer } from 'lucide-react';
import { useState } from 'react';

import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { TestStatusBadge } from '@/components/tests/TestStatusBadge';
import { Button, buttonVariants } from '@/components/ui/button';
import { myTestsQuery } from '@/hooks/useStudent';
import { plural } from '@/lib/format';
import type { StudentTest } from '@/types/api';

export const Route = createFileRoute('/_student/tests/')({
  head: () => ({ meta: [{ title: 'Tests · Harvee' }] }),
  component: TestsPage,
});

function TestsPage() {
  const tests = useQuery(myTestsQuery);
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<StudentTest | null>(null);

  return (
    <>
      <PageHeader title="Tests" description="Active tests from the courses you are enrolled in." />
      {tests.isPending ? (
        <LoadingState rows={3} label="Loading tests" />
      ) : tests.isError ? (
        <ErrorState message={tests.error.message} onRetry={() => void tests.refetch()} />
      ) : tests.data.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No tests to take"
          message="Tests appear here once you enrol in a course that has active tests."
          action={
            <Link to="/courses" className={buttonVariants()}>
              Browse courses
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {tests.data.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-border p-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold">{t.title}</h2>
                  <TestStatusBadge status={t.status} />
                </div>
                <p className="text-sm text-muted-foreground">{t.courseTitle}</p>
                <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <ClipboardList aria-hidden className="size-4" />{' '}
                    {plural(t.questionCount, 'question')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Timer aria-hidden className="size-4" /> {plural(t.durationMinutes, 'minute')}
                  </span>
                </p>
              </div>
              <TestAction test={t} onStart={() => setConfirm(t)} />
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Start “${confirm?.title ?? ''}”?`}
        description={
          confirm && (
            <>
              <p>
                {plural(confirm.questionCount, 'question')},{' '}
                {plural(confirm.durationMinutes, 'minute')}.
              </p>
              <p>
                The timer starts now and <strong>keeps running if you leave</strong> the page. Your
                answers are saved as you go, and the test is submitted automatically when time is
                up.
              </p>
            </>
          )
        }
        confirmLabel="Start test"
        onConfirm={() => {
          if (!confirm) return;
          const id = confirm.id;
          setConfirm(null);
          void navigate({ to: '/tests/$testId/take', params: { testId: id } });
        }}
      />
    </>
  );
}

function TestAction({ test, onStart }: { test: StudentTest; onStart: () => void }) {
  if (test.status === 'in_progress') {
    return (
      <Link
        to="/tests/$testId/take"
        params={{ testId: test.id }}
        preload={false}
        className={buttonVariants()}
      >
        <RotateCcw aria-hidden /> Resume
      </Link>
    );
  }
  if (test.status === 'submitted') {
    return test.attemptId ? (
      <Link
        to="/results/$attemptId"
        params={{ attemptId: test.attemptId }}
        className={buttonVariants({ variant: 'secondary' })}
      >
        <Eye aria-hidden /> View result
      </Link>
    ) : (
      <span className="text-sm font-bold text-muted-foreground">Done</span>
    );
  }
  return (
    <Button onClick={onStart}>
      <Play aria-hidden /> Start
    </Button>
  );
}
