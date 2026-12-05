import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import { adminDashboardSchema, studentDashboardSchema } from './dashboard.dto.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const security = [{ cookieAuth: [] }];

registry.registerPath({
  method: 'get',
  path: '/api/dashboard/admin',
  summary: 'Admin dashboard',
  description:
    'Counts, the 10 most recent enrollments and the 10 most recent submissions. Expired attempts are finalized first, so they count as submitted; in-progress attempts are shown separately.',
  tags: ['Dashboards'],
  security,
  responses: {
    200: { description: 'The dashboard', content: json(z.object({ data: adminDashboardSchema })) },
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/dashboard/me',
  summary: 'Student dashboard',
  description:
    'Enrolled, enabled courses with progress (submitted attempts / active tests) and average score, plus the 5 most recent results. Expired attempts are finalized for this student first.',
  tags: ['Dashboards'],
  security,
  responses: {
    200: {
      description: 'The dashboard',
      content: json(z.object({ data: studentDashboardSchema })),
    },
    401: errorResponse('Not signed in'),
    403: errorResponse('Not a student'),
  },
});
