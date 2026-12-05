import { errorResponse, registry } from '../../docs/registry.js';
import { z } from '../../lib/zod.js';
import {
  answerBodySchema,
  idParamsSchema,
  resultSchema,
  savedAnswerResponseSchema,
  startResponseSchema,
  submitBodySchema,
} from './attempt.dto.js';
import {
  adminAttemptSchema,
  historyQuerySchema,
  resultItemSchema,
  reviewSchema,
  testAttemptsQuerySchema,
} from './history.dto.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const security = [{ cookieAuth: [] }];
const studentErrors = {
  401: errorResponse('Not signed in'),
  403: errorResponse('Not a student'),
};

registry.registerPath({
  method: 'post',
  path: '/api/tests/{id}/start',
  summary: 'Start or resume a test (student)',
  description:
    'Needs the student to be enrolled, the course enabled and the test active. A repeat call resumes the same attempt. ' +
    'There are no retakes: once submitted, starting again is 409. ' +
    'The response never contains correct answers. `savedAnswers` are the student’s own selections, for resuming. ' +
    'Use `attempt.expiresAt - attempt.serverNow` for the countdown.',
  tags: ['Taking tests'],
  security,
  request: { params: idParamsSchema },
  responses: {
    200: {
      description: 'The attempt and its questions',
      content: json(z.object({ data: startResponseSchema })),
    },
    400: errorResponse('Invalid id'),
    ...studentErrors,
    403: errorResponse('Not enrolled in the course (or not a student)'),
    404: errorResponse('Test not found, inactive, or its course is disabled'),
    409: errorResponse('Already submitted'),
  },
});

registry.registerPath({
  method: 'put',
  path: '/api/attempts/{id}/answers',
  summary: 'Autosave one answer (student)',
  description:
    'Upserts one answer, checked against the real question and option ids. Allowed while the attempt is in progress and now <= expiresAt + 30s; otherwise 409.',
  tags: ['Taking tests'],
  security,
  request: { params: idParamsSchema, body: { required: true, content: json(answerBodySchema) } },
  responses: {
    200: { description: 'Saved', content: json(z.object({ data: savedAnswerResponseSchema })) },
    400: errorResponse('Unknown question or option, or invalid body'),
    ...studentErrors,
    404: errorResponse('Not your attempt'),
    409: errorResponse('The attempt is closed'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/attempts/{id}/submit',
  summary: 'Submit an attempt (student)',
  description:
    'Optional body `{ answers }` is merged over the saved answers. Scored on the server. ' +
    'After the deadline plus the 30s grace it does not fail: the payload is ignored, the saved answers are scored and `autoSubmitted` is true (200). ' +
    'Submitting an already submitted attempt is 409; of two simultaneous submits one wins.',
  tags: ['Taking tests'],
  security,
  request: { params: idParamsSchema, body: { required: false, content: json(submitBodySchema) } },
  responses: {
    200: { description: 'The result', content: json(z.object({ data: resultSchema })) },
    400: errorResponse('Unknown question or option, or duplicate question'),
    ...studentErrors,
    404: errorResponse('Not your attempt'),
    409: errorResponse('Already submitted'),
  },
});

const pageMeta = z.object({ page: z.number(), limit: z.number(), total: z.number() });

registry.registerPath({
  method: 'get',
  path: '/api/attempts/me',
  summary: 'My results history (student)',
  description:
    'Submitted attempts, newest first. Expired attempts are finalized first. Results of a disabled course are hidden until it is re-enabled.',
  tags: ['Results'],
  security,
  request: { query: historyQuerySchema },
  responses: {
    200: {
      description: 'A page of results',
      content: json(z.object({ data: z.array(resultItemSchema), meta: pageMeta })),
    },
    400: errorResponse('Invalid query'),
    ...studentErrors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/attempts/{id}',
  summary: 'Review a submitted attempt (student)',
  description:
    'Full review including the correct option of every question. Only available after submission (409 before), and only to the attempt’s owner (another student’s attempt is 404).',
  tags: ['Results'],
  security,
  request: { params: idParamsSchema },
  responses: {
    200: { description: 'The review', content: json(z.object({ data: reviewSchema })) },
    400: errorResponse('Invalid id'),
    ...studentErrors,
    404: errorResponse('Not your attempt'),
    409: errorResponse('Not submitted yet'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/tests/{id}/attempts',
  summary: 'Attempts on a test (admin)',
  description: 'Every student’s attempt. All expired attempts are finalized first.',
  tags: ['Results'],
  security,
  request: { params: idParamsSchema, query: testAttemptsQuerySchema },
  responses: {
    200: {
      description: 'A page of attempts',
      content: json(z.object({ data: z.array(adminAttemptSchema), meta: pageMeta })),
    },
    400: errorResponse('Invalid id or query'),
    401: errorResponse('Not signed in'),
    403: errorResponse('Not an admin'),
    404: errorResponse('Test not found'),
  },
});
