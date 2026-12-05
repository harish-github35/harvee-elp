import type { AdminDashboard, StudentDashboard } from '@/types/api';

import { api, unwrap } from './api';

export async function getStudentDashboard(): Promise<StudentDashboard> {
  return (await unwrap(api.GET('/api/dashboard/me'))).data;
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  return (await unwrap(api.GET('/api/dashboard/admin'))).data;
}
