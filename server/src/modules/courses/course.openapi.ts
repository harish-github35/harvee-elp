import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import {
  adminCourseSchema,
  createCourseBodySchema,
  idParamsSchema,
  listQuerySchema,
  statusBodySchema,
  studentCourseSchema,
  updateCourseBodySchema,
} from './course.dto.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const security = [{ cookieAuth: [] }];
const meta = z.object({ page: z.number(), limit: z.number(), total: z.number() });

registry.registerPath({
  method: 'get',
  path: '/api/courses',
  summary: 'List courses',
  description:
    'Admin: every course (optionally filtered by `status`). Student: enabled courses only (the catalogue); `status` is ignored.',
  tags: ['Courses'],
  security,
  request: { query: listQuerySchema },
  responses: {
    200: {
      description: 'A page of courses. Admins also receive `status`, `createdBy`, `updatedAt`.',
      content: json(z.object({ data: z.array(studentCourseSchema.or(adminCourseSchema)), meta })),
    },
    400: errorResponse('Invalid query'),
    401: errorResponse('Not signed in'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/courses/{id}',
  summary: 'Course detail',
  description: 'A student gets 404 for a disabled course.',
  tags: ['Courses'],
  security,
  request: { params: idParamsSchema },
  responses: {
    200: {
      description: 'The course',
      content: json(z.object({ data: adminCourseSchema.or(studentCourseSchema) })),
    },
    400: errorResponse('Invalid id'),
    401: errorResponse('Not signed in'),
    404: errorResponse('Not found (or disabled, for a student)'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/courses',
  summary: 'Create a course (admin)',
  tags: ['Courses'],
  security,
  request: { body: { required: true, content: json(createCourseBodySchema) } },
  responses: {
    201: { description: 'Created', content: json(z.object({ data: adminCourseSchema })) },
    400: errorResponse('Validation failed (including a non-http(s) thumbnailUrl)'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    409: errorResponse('A course with this title already exists (case-insensitive)'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/courses/{id}',
  summary: 'Update a course (admin)',
  description: 'Partial update. `thumbnailUrl: null` removes the thumbnail.',
  tags: ['Courses'],
  security,
  request: {
    params: idParamsSchema,
    body: { required: true, content: json(updateCourseBodySchema) },
  },
  responses: {
    200: { description: 'Updated', content: json(z.object({ data: adminCourseSchema })) },
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    404: errorResponse('Not found'),
    409: errorResponse('A course with this title already exists'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/courses/{id}/status',
  summary: 'Enable or disable a course (admin)',
  description:
    'A disabled course is hidden from students everywhere. Enrollments and history are kept.',
  tags: ['Courses'],
  security,
  request: { params: idParamsSchema, body: { required: true, content: json(statusBodySchema) } },
  responses: {
    200: { description: 'Updated', content: json(z.object({ data: adminCourseSchema })) },
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    404: errorResponse('Not found'),
    409: errorResponse('The course has enrollments; disable it instead'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/courses/{id}',
  summary: 'Delete a course (admin)',
  description:
    'Returns 409 "disable it instead" if the course has enrollments (tests are added to this guard in Step 6).',
  tags: ['Courses'],
  security,
  request: { params: idParamsSchema },
  responses: {
    204: { description: 'Deleted' },
    400: errorResponse('Invalid id'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    404: errorResponse('Not found'),
  },
});
