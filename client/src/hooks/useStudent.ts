import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getReview, listMyResults } from '@/services/attempts';
import { getCourse, listCourses } from '@/services/courses';
import { getStudentDashboard } from '@/services/dashboard';
import { enroll, listMyEnrollments } from '@/services/enrollments';
import { ApiError } from '@/services/errors';
import { queryKeys } from '@/services/queryKeys';
import { listMyTests } from '@/services/tests';

export const coursesQuery = (page: number) =>
  queryOptions({ queryKey: queryKeys.courses.list({ page }), queryFn: () => listCourses(page) });

export const courseQuery = (id: string) =>
  queryOptions({ queryKey: queryKeys.courses.detail(id), queryFn: () => getCourse(id) });

export const myEnrollmentsQuery = queryOptions({
  queryKey: queryKeys.enrollments.mine,
  queryFn: listMyEnrollments,
});

export const myTestsQuery = queryOptions({
  queryKey: queryKeys.tests.mine,
  queryFn: listMyTests,
  refetchOnWindowFocus: 'always',
});

export const studentDashboardQuery = queryOptions({
  queryKey: queryKeys.dashboard.me,
  queryFn: getStudentDashboard,
  refetchOnWindowFocus: 'always',
});

/** Enroll: invalidates courses, enrollments, tests and dashboard. A duplicate (409) shows the server's message. */
export function useEnroll() {
  const queryClient = useQueryClient();
  const invalidate = () =>
    Promise.all(
      [
        queryKeys.courses.all,
        queryKeys.enrollments.all,
        queryKeys.tests.all,
        queryKeys.dashboard.all,
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  return useMutation({
    mutationFn: (course: { id: string; title: string }) => enroll(course.id),
    onSuccess: async (_data, course) => {
      toast.success(`Enrolled in ${course.title}`);
      await invalidate();
    },
    onError: async (err) => {
      toast.error(err.message);
      if (err instanceof ApiError && err.status === 409) await invalidate();
    },
  });
}

export const myResultsQuery = (page: number) =>
  queryOptions({
    queryKey: queryKeys.attempts.mine(page),
    queryFn: () => listMyResults(page),
    refetchOnWindowFocus: 'always',
  });

/** A submitted attempt never changes, so the review is cached for good. */
export const reviewQuery = (attemptId: string) =>
  queryOptions({
    queryKey: queryKeys.attempts.review(attemptId),
    queryFn: () => getReview(attemptId),
    staleTime: Infinity,
  });
