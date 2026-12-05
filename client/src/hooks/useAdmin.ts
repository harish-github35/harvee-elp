import { queryOptions, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  getAdminCourse,
  listAdminCourses,
  listCourseTests,
  listEnrolledStudents,
  type CourseStatus,
} from '@/services/adminCourses';
import { getTest, listTestAttempts, type AttemptStatus } from '@/services/adminTests';
import { getAdminDashboard } from '@/services/dashboard';
import { queryKeys } from '@/services/queryKeys';

export const adminCoursesQuery = (page: number, status?: CourseStatus) =>
  queryOptions({
    queryKey: queryKeys.courses.list({ page, status }),
    queryFn: () => listAdminCourses(page, status),
  });

export const adminCourseQuery = (id: string) =>
  queryOptions({ queryKey: queryKeys.courses.detail(id), queryFn: () => getAdminCourse(id) });

export const courseTestsQuery = (courseId: string) =>
  queryOptions({
    queryKey: queryKeys.courses.tests(courseId),
    queryFn: () => listCourseTests(courseId),
  });

export const enrolledStudentsQuery = (courseId: string, page: number) =>
  queryOptions({
    queryKey: queryKeys.courses.students(courseId, page),
    queryFn: () => listEnrolledStudents(courseId, page),
  });

/** Admin edits invalidate that resource plus the dashboard. */
export function useInvalidate() {
  const queryClient = useQueryClient();
  return useCallback(
    (...keys: readonly (readonly unknown[])[]) =>
      Promise.all(
        [...keys, queryKeys.dashboard.all].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
    [queryClient],
  );
}

export const adminTestQuery = (id: string) =>
  queryOptions({ queryKey: queryKeys.tests.detail(id), queryFn: () => getTest(id) });

export const testAttemptsQuery = (testId: string, page: number, status?: AttemptStatus) =>
  queryOptions({
    queryKey: queryKeys.tests.attempts(testId, { page, status }),
    queryFn: () => listTestAttempts(testId, page, status),
    refetchOnWindowFocus: 'always',
  });

export const adminDashboardQuery = queryOptions({
  queryKey: queryKeys.dashboard.admin,
  queryFn: getAdminDashboard,
  refetchOnWindowFocus: 'always',
});
