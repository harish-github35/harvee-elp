import type { Course, Page, PageMeta } from '@/types/api';

import { api, unwrap } from './api';

export const PAGE_SIZE = 12;

/** Students get enabled courses only (the server filters). */
export async function listCourses(page: number): Promise<Page<Course>> {
  const { data, meta } = await unwrap(
    api.GET('/api/courses', { params: { query: { page, limit: PAGE_SIZE } } }),
  );
  return { items: data, meta: meta as PageMeta };
}

export async function getCourse(id: string): Promise<Course> {
  return (await unwrap(api.GET('/api/courses/{id}', { params: { path: { id } } }))).data;
}
