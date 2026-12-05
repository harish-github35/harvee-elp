import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import {
  enrolledStudentSchema,
  enrollBodySchema,
  enrollmentSchema,
  idParamsSchema,
  listEnrolledQuerySchema,
  myCourseSchema,
} from './enrollment.dto.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const security = [{ cookieAuth: [] }];

registry.registerPath({
  method: 'post',
  path: '/api/enrollments',
  summary: 'Enroll in a course (student)',
  description:
    'The student is taken from the login cookie, never from the body. There is no unenroll.',
  tags: ['Enrollments'],
  security,
  request: { body: { required: true, content: json(enrollBodySchema) } },
  responses: {
    201: { description: 'Enrolled', content: json(z.object({ data: enrollmentSchema })) },
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not a student'),
    404: errorResponse('Course not found, or disabled'),
    409: errorResponse('Already enrolled'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/enrollments/me',
  summary: 'My courses (student)',
  description:
    'Enrolled courses that are enabled, newest enrollment first. A disabled course is hidden here; the enrollment itself is kept.',
  tags: ['Enrollments'],
  security,
  responses: {
    200: {
      description: 'My courses',
      content: json(
        z.object({ data: z.array(myCourseSchema), meta: z.object({ total: z.number() }) }),
      ),
    },
    401: errorResponse('Not signed in'),
    403: errorResponse('Not a student'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/courses/{id}/enrollments',
  summary: 'Students enrolled in a course (admin)',
  description:
    'Works for disabled courses too. Each student includes progress in this course (submitted attempts / active tests, and the average score).',
  tags: ['Enrollments'],
  security,
  request: { params: idParamsSchema, query: listEnrolledQuerySchema },
  responses: {
    200: {
      description: 'A page of enrolled students',
      content: json(
        z.object({
          data: z.array(enrolledStudentSchema),
          meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
        }),
      ),
    },
    400: errorResponse('Invalid id or query'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    404: errorResponse('Course not found'),
  },
});
