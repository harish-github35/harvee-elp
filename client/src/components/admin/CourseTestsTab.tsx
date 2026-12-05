import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ClipboardList, Timer } from 'lucide-react';

import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { courseTestsQuery } from '@/hooks/useAdmin';
import { plural } from '@/lib/format';

import { NewTestDialog } from './NewTestDialog';
import { TestActiveBadge } from './TestActiveBadge';

export function CourseTestsTab({ courseId }: { courseId: string }) {
  const tests = useQuery(courseTestsQuery(courseId));
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <NewTestDialog courseId={courseId} />
      </div>
      {tests.isPending ? (
        <LoadingState rows={2} label="Loading tests" />
      ) : tests.isError ? (
        <ErrorState message={tests.error.message} onRetry={() => void tests.refetch()} />
      ) : tests.data.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No tests yet"
          message="Create a test, add questions, then activate it."
        />
      ) : (
        <ul className="space-y-3">
          {tests.data.map((t) => (
            <li
              key={t.id}
              className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border p-4 transition-colors duration-150 hover:border-primary"
            >
              <div className="space-y-1">
                <h3 className="text-lg">
                  <Link
                    to="/admin/tests/$testId"
                    params={{ testId: t.id }}
                    className="text-primary-strong underline-offset-4 hover:underline after:absolute after:inset-0 after:rounded-2xl"
                  >
                    {t.title}
                  </Link>
                </h3>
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
              <TestActiveBadge active={t.isActive} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
