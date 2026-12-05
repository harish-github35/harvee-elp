import type { StudentDashboard } from '@/types/api';

import { api, unwrap } from './api';

export async function getStudentDashboard(): Promise<StudentDashboard> {
  return (await unwrap(api.GET('/api/dashboard/me'))).data;
}
