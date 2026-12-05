import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BookOpen, CheckCircle2, ClipboardList, Clock, GraduationCap, Zap } from 'lucide-react';

import { PageHeader } from '@/components/common/PageHeader';
import { StatTile } from '@/components/common/StatTile';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { buttonVariants } from '@/components/ui/button';
import { adminDashboardQuery } from '@/hooks/useAdmin';
import { formatDateTime, formatPercent } from '@/lib/format';

export const Route = createFileRoute('/_admin/admin/')({
  head: () => ({ meta: [{ title: 'Dashboard · Admin · Harvee' }] }),
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  const dashboard = useQuery(adminDashboardQuery);
  return (
    <>
      <PageHeader
        title="Admin dashboard"
        description="Students, courses, tests and the latest activity."
        actions={
          <Link to="/admin/courses" className={buttonVariants()}>
            <BookOpen aria-hidden /> Manage courses
          </Link>
        }
      />
      {dashboard.isPending ? (
        <LoadingState rows={4} label="Loading dashboard" />
      ) : dashboard.isError ? (
        <ErrorState message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              icon={<GraduationCap />}
              label="Students"
              value={dashboard.data.counts.students}
            />
            <StatTile icon={<BookOpen />} label="Courses" value={dashboard.data.counts.courses} />
            <StatTile icon={<ClipboardList />} label="Tests" value={dashboard.data.counts.tests} />
            <StatTile
              icon={<CheckCircle2 />}
              label={`Submitted attempts · ${dashboard.data.counts.inProgressAttempts} in progress`}
              value={dashboard.data.counts.submittedAttempts}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="enrollments-heading" className="min-w-0 space-y-4">
              <h2 id="enrollments-heading">Recent enrollments</h2>
              {dashboard.data.recentEnrollments.length === 0 ? (
                <EmptyState
                  title="No enrollments yet"
                  message="Enrollments appear here as students join courses."
                />
              ) : (
                <ul className="divide-y-2 divide-border rounded-2xl border-2 border-border">
                  {dashboard.data.recentEnrollments.map((e) => (
                    <li
                      key={e.id}
                      className="relative flex flex-wrap items-center justify-between gap-2 p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold">{e.student.name}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          <Link
                            to="/admin/courses/$courseId"
                            params={{ courseId: e.course.id }}
                            search={{ tab: 'students', page: 1 }}
                            className="text-primary-strong hover:underline after:absolute after:inset-0"
                          >
                            {e.course.title}
                          </Link>
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(e.enrolledAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="submissions-heading" className="min-w-0 space-y-4">
              <h2 id="submissions-heading">Recent submissions</h2>
              {dashboard.data.recentSubmissions.length === 0 ? (
                <EmptyState
                  icon={<Clock />}
                  title="No submissions yet"
                  message="Scores appear here as students submit tests."
                />
              ) : (
                <ul className="divide-y-2 divide-border rounded-2xl border-2 border-border">
                  {dashboard.data.recentSubmissions.map((s) => (
                    <li
                      key={s.attemptId}
                      className="relative flex flex-wrap items-center justify-between gap-2 p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold">{s.student.name}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          <Link
                            to="/admin/tests/$testId/attempts"
                            params={{ testId: s.test.id }}
                            className="text-primary-strong hover:underline after:absolute after:inset-0"
                          >
                            {s.test.title}
                          </Link>{' '}
                          · {s.course.title}
                        </p>
                        {s.autoSubmitted && (
                          <p className="inline-flex items-center gap-1 text-xs font-bold text-info">
                            <Zap aria-hidden className="size-3.5" /> Auto-submitted
                          </p>
                        )}
                      </div>
                      <p className="text-right">
                        <span className="block text-lg font-extrabold">
                          {formatPercent(s.percentage)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {s.score} / {s.total} · {formatDateTime(s.submittedAt)}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
