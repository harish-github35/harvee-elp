import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { BookOpen } from 'lucide-react';

import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { CourseCard } from '@/components/courses/CourseCard';
import { ProgressMeter } from '@/components/courses/ProgressMeter';
import { buttonVariants } from '@/components/ui/button';
import { studentDashboardQuery } from '@/hooks/useStudent';

export const Route = createFileRoute('/_student/my-courses')({
  head: () => ({ meta: [{ title: 'My courses · Harvee' }] }),
  component: MyCoursesPage,
});

/** Enrolled (enabled) courses with progress: from the student dashboard, which carries progress. */
function MyCoursesPage() {
  const dashboard = useQuery(studentDashboardQuery);
  return (
    <>
      <PageHeader
        title="My courses"
        description="Courses you are enrolled in, with your progress."
      />
      {dashboard.isPending ? (
        <LoadingState rows={3} label="Loading your courses" />
      ) : dashboard.isError ? (
        <ErrorState message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      ) : dashboard.data.courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="You're not enrolled in any course yet"
          message="Browse the catalogue and enrol to get started."
          action={
            <Link to="/courses" className={buttonVariants()}>
              Browse courses
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dashboard.data.courses.map(({ course, progress }) => (
            <CourseCard key={course.id} course={course}>
              <div className="mt-auto pt-2">
                <ProgressMeter progress={progress} />
              </div>
            </CourseCard>
          ))}
        </div>
      )}
    </>
  );
}
