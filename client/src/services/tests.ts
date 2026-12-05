import type { StudentTest } from '@/types/api';

import { api, unwrap } from './api';

/** Active tests in the student's enabled, enrolled courses, tagged with their attempt status. */
export async function listMyTests(): Promise<StudentTest[]> {
  return (await unwrap(api.GET('/api/tests', { params: { query: { page: 1, limit: 100 } } }))).data;
}
