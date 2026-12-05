import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import {
  activeBodySchema,
  createTestBodySchema,
  listTestsQuerySchema,
  questionBodySchema,
  questionDtoSchema,
  questionParamsSchema,
  studentTestSchema,
  testDetailSchema,
  testIdParamsSchema,
  testSummarySchema,
  updateTestBodySchema,
} from './test.dto.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const security = [{ cookieAuth: [] }];
const adminErrors = {
  401: errorResponse('Not signed in'),
  403: errorResponse('Not an admin'),
};
const LOCK_NOTE = 'Returns 409 once any attempt exists: questions are locked.';

registry.registerPath({
  method: 'post',
  path: '/api/courses/{id}/tests',
  summary: 'Create a test in a course (admin)',
  description: 'Starts inactive with no questions. The title is unique within the course.',
  tags: ['Tests (admin)'],
  security,
  request: {
    params: testIdParamsSchema,
    body: { required: true, content: json(createTestBodySchema) },
  },
  responses: {
    201: { description: 'Created', content: json(z.object({ data: testDetailSchema })) },
    400: errorResponse('Validation failed'),
    ...adminErrors,
    404: errorResponse('Course not found'),
    409: errorResponse('A test with this title already exists in this course'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/courses/{id}/tests',
  summary: 'List a course’s tests (admin)',
  tags: ['Tests (admin)'],
  security,
  request: { params: testIdParamsSchema, query: listTestsQuerySchema },
  responses: {
    200: {
      description: 'A page of tests',
      content: json(
        z.object({
          data: z.array(testSummarySchema),
          meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
        }),
      ),
    },
    400: errorResponse('Invalid id or query'),
    ...adminErrors,
    404: errorResponse('Course not found'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/tests/{id}',
  summary: 'A test with its questions and correct answers (admin)',
  tags: ['Tests (admin)'],
  security,
  request: { params: testIdParamsSchema },
  responses: {
    200: { description: 'The test', content: json(z.object({ data: testDetailSchema })) },
    400: errorResponse('Invalid id'),
    ...adminErrors,
    404: errorResponse('Not found'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/tests/{id}',
  summary: 'Update title or duration (admin)',
  tags: ['Tests (admin)'],
  security,
  request: {
    params: testIdParamsSchema,
    body: { required: true, content: json(updateTestBodySchema) },
  },
  responses: {
    200: { description: 'Updated', content: json(z.object({ data: testDetailSchema })) },
    400: errorResponse('Validation failed'),
    ...adminErrors,
    404: errorResponse('Not found'),
    409: errorResponse('A test with this title already exists in this course'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/tests/{id}/active',
  summary: 'Activate or deactivate a test (admin)',
  description:
    'Returns 409 when activating a test that has no questions. Deactivating is always allowed.',
  tags: ['Tests (admin)'],
  security,
  request: {
    params: testIdParamsSchema,
    body: { required: true, content: json(activeBodySchema) },
  },
  responses: {
    200: { description: 'Updated', content: json(z.object({ data: testDetailSchema })) },
    400: errorResponse('Validation failed'),
    ...adminErrors,
    404: errorResponse('Not found'),
    409: errorResponse('The test has no questions'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/tests/{id}',
  summary: 'Delete a test (admin)',
  description: 'Returns 409 if any attempt exists.',
  tags: ['Tests (admin)'],
  security,
  request: { params: testIdParamsSchema },
  responses: {
    204: { description: 'Deleted' },
    400: errorResponse('Invalid id'),
    ...adminErrors,
    404: errorResponse('Not found'),
    409: errorResponse('The test has attempts'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/tests/{id}/questions',
  summary: 'Add a question (admin)',
  description: `2 to 6 options; \`correctOptionIndex\` is the position of the correct option. ${LOCK_NOTE}`,
  tags: ['Tests (admin)'],
  security,
  request: {
    params: testIdParamsSchema,
    body: { required: true, content: json(questionBodySchema) },
  },
  responses: {
    201: { description: 'Added', content: json(z.object({ data: questionDtoSchema })) },
    400: errorResponse('Validation failed'),
    ...adminErrors,
    404: errorResponse('Test not found'),
    409: errorResponse('Questions are locked (attempts exist)'),
  },
});

registry.registerPath({
  method: 'put',
  path: '/api/tests/{id}/questions/{questionId}',
  summary: 'Replace a question (admin)',
  description: `Option ids are regenerated. ${LOCK_NOTE}`,
  tags: ['Tests (admin)'],
  security,
  request: {
    params: questionParamsSchema,
    body: { required: true, content: json(questionBodySchema) },
  },
  responses: {
    200: { description: 'Replaced', content: json(z.object({ data: questionDtoSchema })) },
    400: errorResponse('Validation failed'),
    ...adminErrors,
    404: errorResponse('Test or question not found'),
    409: errorResponse('Questions are locked (attempts exist)'),
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/tests/{id}/questions/{questionId}',
  summary: 'Delete a question (admin)',
  description: `${LOCK_NOTE} Also 409 when it is the last question of an active test.`,
  tags: ['Tests (admin)'],
  security,
  request: { params: questionParamsSchema },
  responses: {
    204: { description: 'Deleted' },
    400: errorResponse('Invalid id'),
    ...adminErrors,
    404: errorResponse('Test or question not found'),
    409: errorResponse('Questions are locked, or it is the last question of an active test'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/tests',
  summary: 'My tests (student)',
  description:
    'Active tests in the courses the student is enrolled in (enabled courses only), each tagged not_started, in_progress or submitted. An expired attempt is finalized first, so it shows as submitted.',
  tags: ['Taking tests'],
  security,
  request: { query: listTestsQuerySchema },
  responses: {
    200: {
      description: 'A page of tests',
      content: json(
        z.object({
          data: z.array(studentTestSchema),
          meta: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
        }),
      ),
    },
    400: errorResponse('Invalid query'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not a student'),
  },
});
