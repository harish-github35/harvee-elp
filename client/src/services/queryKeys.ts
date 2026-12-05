/** All Query keys live here. Invalidate by prefix (see DECISIONS.md). */
export const queryKeys = {
  auth: { me: ['auth', 'me'] as const },
  courses: {
    all: ['courses'] as const,
    list: (params: { page: number; status?: 'enabled' | 'disabled' }) =>
      ['courses', 'list', params] as const,
    detail: (id: string) => ['courses', 'detail', id] as const,
    tests: (id: string) => ['courses', 'tests', id] as const,
    students: (id: string, page: number) => ['courses', 'students', id, { page }] as const,
  },
  enrollments: {
    all: ['enrollments'] as const,
    mine: ['enrollments', 'mine'] as const,
  },
  tests: {
    all: ['tests'] as const,
    mine: ['tests', 'mine'] as const,
    detail: (id: string) => ['tests', 'detail', id] as const,
    attempts: (id: string, params: { page: number; status?: 'in_progress' | 'submitted' }) =>
      ['tests', 'attempts', id, params] as const,
  },
  attempts: {
    all: ['attempts'] as const,
    mine: (page: number) => ['attempts', 'mine', { page }] as const,
    review: (id: string) => ['attempts', 'review', id] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    me: ['dashboard', 'me'] as const,
    admin: ['dashboard', 'admin'] as const,
  },
};
