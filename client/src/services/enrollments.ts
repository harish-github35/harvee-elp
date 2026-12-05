import type { Enrollment, MyCourse } from '@/types/api';

import { api, unwrap } from './api';

export async function enroll(courseId: string): Promise<Enrollment> {
  return (await unwrap(api.POST('/api/enrollments', { body: { courseId } }))).data;
}

export async function listMyEnrollments(): Promise<MyCourse[]> {
  return (await unwrap(api.GET('/api/enrollments/me'))).data;
}
