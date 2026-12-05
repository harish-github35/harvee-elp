import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, ClipboardList, Timer } from 'lucide-react';

import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { CourseThumb } from '@/components/courses/CourseThumb';
import { TestStatusBadge } from '@/components/tests/TestStatusBadge';
import { Button } from '@/components/ui/button';
import { courseQuery, myEnrollmentsQuery, myTestsQuery, useEnroll } from '@/hooks/useStudent';
import { formatDate, plural } from '@/lib/format';
import { ApiError } from '@/services/errors';

export const Route = createFileRoute('/_student/courses/$courseId')({
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(courseQuery(params.courseId));
    } catch (err) {
      // Disabled, missing and malformed ids all mean "not here" for a student.
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) throw notFound();
      throw err;
    }
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Course'} · Harvee` }] }),
  component: CourseDetailPage,
});

function CourseDetailPage() {
  const { courseId } = Route.useParams();
  const { data: course } = useQuery({
    ...courseQuery(courseId),
    initialData: Route.useLoaderData(),
  });
  const enrollments = useQuery(myEnrollmentsQuery);
  const enroll = useEnroll();
  const enrollment = enrollments.data?.find((e) => e.course.id === courseId);

  return (
    <div className="space-y-8">
      <Link
        to="/courses"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary-strong hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> All courses
      </Link>

      <section className="grid gap-6 md:grid-cols-[2fr_3fr]">
        <CourseThumb url={course.thumbnailUrl} className="rounded-2xl border-2 border-border" />
        <div className="space-y-4">
          <h1>{course.title}</h1>
          <p className="whitespace-pre-line">{course.description}</p>
          {enrollments.isPending ? (
            <LoadingState
              rows={1}
              label="Checking enrolment"
              className="[&>div]:h-12 [&>div]:w-48"
            />
          ) : enrollment ? (
            <p className="flex items-center gap-2 font-bold text-success">
              <CheckCircle2 aria-hidden className="size-5" /> Enrolled on{' '}
              {formatDate(enrollment.enrolledAt)}
            </p>
          ) : (
            <Button
              size="lg"
              disabled={enroll.isPending}
              onClick={() => enroll.mutate({ id: course.id, title: course.title })}
            >
              {enroll.isPending ? 'Enrolling…' : 'Enrol in this course'}
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="tests-heading" className="space-y-4">
        <h2 id="tests-heading">Tests</h2>
        {enrollment ? (
          <CourseTests courseId={courseId} />
        ) : (
          <EmptyState
            icon={<ClipboardList />}
            title="Enrol to see the tests"
            message="Tests for this course appear here once you are enrolled."
          />
        )}
      </section>
    </div>
  );
}

function CourseTests({ courseId }: { courseId: string }) {
  const tests = useQuery(myTestsQuery);
  if (tests.isPending) return <LoadingState rows={2} label="Loading tests" />;
  if (tests.isError)
    return <ErrorState message={tests.error.message} onRetry={() => void tests.refetch()} />;
  const list = tests.data.filter((t) => t.courseId === courseId);
  if (list.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="No tests yet"
        message="Your instructor hasn't published a test for this course yet."
      />
    );
  }
  return (
    <ul className="space-y-3">
      {list.map((t) => (
        <li
          key={t.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border p-4"
        >
          <div className="space-y-1">
            <h3 className="text-lg">{t.title}</h3>
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ClipboardList aria-hidden className="size-4" />{' '}
                {plural(t.questionCount, 'question')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Timer aria-hidden className="size-4" /> {plural(t.durationMinutes, 'minute')}
              </span>
            </p>
          </div>
          <TestStatusBadge status={t.status} />
        </li>
      ))}
    </ul>
  );
}
