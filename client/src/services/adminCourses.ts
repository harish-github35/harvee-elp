import type { AdminCourse, EnrolledStudent, Page, PageMeta } from '@/types/api';
import type { components } from '@/types/schema';

import { api, unwrap } from './api';
import { ApiError } from './errors';

export type CourseStatus = AdminCourse['status'];
export type AdminTestSummary = components['schemas']['AdminTestSummary'];
export const ADMIN_PAGE_SIZE = 10;

export async function listAdminCourses(
  page: number,
  status?: CourseStatus,
): Promise<Page<AdminCourse>> {
  const { data, meta } = await unwrap(
    api.GET('/api/courses', { params: { query: { page, limit: ADMIN_PAGE_SIZE, status } } }),
  );
  return { items: data as AdminCourse[], meta: meta as PageMeta };
}

export async function getAdminCourse(id: string): Promise<AdminCourse> {
  return (await unwrap(api.GET('/api/courses/{id}', { params: { path: { id } } })))
    .data as AdminCourse;
}

export async function createCourse(body: components['schemas']['CreateCourseRequest']) {
  return (await unwrap(api.POST('/api/courses', { body }))).data as AdminCourse;
}

export async function updateCourse(id: string, body: components['schemas']['UpdateCourseRequest']) {
  return (await unwrap(api.PATCH('/api/courses/{id}', { params: { path: { id } }, body })))
    .data as AdminCourse;
}

export async function setCourseStatus(id: string, status: CourseStatus) {
  return (
    await unwrap(
      api.PATCH('/api/courses/{id}/status', { params: { path: { id } }, body: { status } }),
    )
  ).data as AdminCourse;
}

/** 204 on success; 409 "disable it instead" when the course has enrollments or tests. */
export async function deleteCourse(id: string): Promise<void> {
  let result;
  try {
    result = await api.DELETE('/api/courses/{id}', { params: { path: { id } } });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection.');
  }
  if (!result.response.ok) {
    const e = (
      result.error as { error?: { code?: ApiError['code']; message?: string } } | undefined
    )?.error;
    throw new ApiError(
      result.response.status,
      e?.code ?? 'INTERNAL_ERROR',
      e?.message ?? 'Could not delete.',
    );
  }
}

export async function listCourseTests(courseId: string): Promise<AdminTestSummary[]> {
  return (
    await unwrap(
      api.GET('/api/courses/{id}/tests', {
        params: { path: { id: courseId }, query: { page: 1, limit: 100 } },
      }),
    )
  ).data;
}

export async function listEnrolledStudents(
  courseId: string,
  page: number,
): Promise<Page<EnrolledStudent>> {
  const { data, meta } = await unwrap(
    api.GET('/api/courses/{id}/enrollments', {
      params: { path: { id: courseId }, query: { page, limit: ADMIN_PAGE_SIZE } },
    }),
  );
  return { items: data, meta: meta as PageMeta };
}
