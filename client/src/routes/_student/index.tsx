import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BookOpen, CheckCircle2, Percent, Trophy } from 'lucide-react';

import { PageHeader } from '@/components/common/PageHeader';
import { StatTile } from '@/components/common/StatTile';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { ProgressMeter } from '@/components/courses/ProgressMeter';
import { ResultRow } from '@/components/tests/ResultRow';
import { buttonVariants } from '@/components/ui/button';
import { useUser } from '@/hooks/useAuth';
import { studentDashboardQuery } from '@/hooks/useStudent';
import { formatPercent } from '@/lib/format';

export const Route = createFileRoute('/_student/')({
  head: () => ({ meta: [{ title: 'Dashboard · Harvee' }] }),
  component: StudentDashboardPage,
});

function StudentDashboardPage() {
  const user = useUser();
  const dashboard = useQuery(studentDashboardQuery);

  return (
    <>
      <PageHeader title={`Hi, ${user.name}`} description="Here is how your learning is going." />
      {dashboard.isPending ? (
        <LoadingState rows={4} label="Loading your dashboard" />
      ) : dashboard.isError ? (
        <ErrorState message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile
              icon={<BookOpen />}
              label="Enrolled courses"
              value={dashboard.data.totals.enrolledCourses}
            />
            <StatTile
              icon={<CheckCircle2 />}
              label="Tests submitted"
              value={dashboard.data.totals.submittedCount}
            />
            <StatTile
              icon={<Percent />}
              label="Average score"
              value={formatPercent(dashboard.data.totals.averagePercentage)}
            />
          </div>

          <section aria-labelledby="courses-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="courses-heading">My courses</h2>
              <Link
                to="/my-courses"
                className="inline-flex min-h-11 items-center text-sm font-bold text-primary-strong hover:underline"
              >
                View all
              </Link>
            </div>
            {dashboard.data.courses.length === 0 ? (
              <EmptyState
                icon={<BookOpen />}
                title="No courses yet"
                message="Enrol in a course to see your progress here."
                action={
                  <Link to="/courses" className={buttonVariants()}>
                    Browse courses
                  </Link>
                }
              />
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {dashboard.data.courses.map(({ course, progress }) => (
                  <li
                    key={course.id}
                    className="relative space-y-3 rounded-2xl border-2 border-border p-4 transition-colors duration-150 hover:border-primary"
                  >
                    <h3 className="text-lg">
                      <Link
                        to="/courses/$courseId"
                        params={{ courseId: course.id }}
                        className="underline-offset-4 hover:underline after:absolute after:inset-0 after:rounded-2xl"
                      >
                        {course.title}
                      </Link>
                    </h3>
                    <ProgressMeter progress={progress} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="results-heading" className="space-y-4">
            <h2 id="results-heading">Recent results</h2>
            {dashboard.data.recentResults.length === 0 ? (
              <EmptyState
                icon={<Trophy />}
                title="No results yet"
                message="Your scores appear here after you submit a test."
              />
            ) : (
              <ul className="space-y-3">
                {dashboard.data.recentResults.map((r) => (
                  <ResultRow key={r.attemptId} result={r} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
