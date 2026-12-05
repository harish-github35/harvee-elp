import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Timer } from 'lucide-react';

import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { courseTestsQuery } from '@/hooks/useAdmin';
import { plural } from '@/lib/format';

import { TestActiveBadge } from './TestActiveBadge';

export function CourseTestsTab({ courseId }: { courseId: string }) {
  const tests = useQuery(courseTestsQuery(courseId));
  if (tests.isPending) return <LoadingState rows={2} label="Loading tests" />;
  if (tests.isError)
    return <ErrorState message={tests.error.message} onRetry={() => void tests.refetch()} />;
  if (tests.data.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="No tests yet"
        message="Add a test to this course."
      />
    );
  }
  return (
    <ul className="space-y-3">
      {tests.data.map((t) => (
        <li
          key={t.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border p-4"
        >
          <div className="space-y-1">
            <h3 className="text-lg">{t.title}</h3>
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
  );
}
