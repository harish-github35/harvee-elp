import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/states';
import { CourseCard } from '@/components/courses/CourseCard';
import { coursesQuery, myEnrollmentsQuery } from '@/hooks/useStudent';

export const Route = createFileRoute('/_student/courses/')({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).catch(1).default(1) }),
  head: () => ({ meta: [{ title: 'Courses · Harvee' }] }),
  component: CataloguePage,
});

function CataloguePage() {
  const { page } = Route.useSearch();
  const courses = useQuery(coursesQuery(page));
  const enrollments = useQuery(myEnrollmentsQuery);
  const enrolledIds = new Set(enrollments.data?.map((e) => e.course.id));

  return (
    <>
      <PageHeader
        title="Courses"
        description="Browse the catalogue and enrol in a course to see its tests."
      />
      {courses.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingState rows={3} label="Loading courses" className="contents [&>div]:h-64" />
        </div>
      ) : courses.isError ? (
        <ErrorState message={courses.error.message} onRetry={() => void courses.refetch()} />
      ) : courses.data.items.length === 0 ? (
        <EmptyState
          title="No courses yet"
          message={
            page > 1
              ? 'There is nothing on this page.'
              : 'Check back soon: new courses will appear here.'
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.data.items.map((course) => (
              <CourseCard key={course.id} course={course} enrolled={enrolledIds.has(course.id)} />
            ))}
          </div>
          <Pagination meta={courses.data.meta} />
        </div>
      )}
    </>
  );
}
