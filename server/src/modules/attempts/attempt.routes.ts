import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './attempt.controller.js';
import { answerBodySchema, idParamsSchema, submitBodySchema } from './attempt.dto.js';
import { historyQuerySchema, testAttemptsQuerySchema } from './history.dto.js';

/** Taking a test, results history and review (student), and a test's attempts (admin). Mounted at `/api`. */
export function createAttemptRouter(): Router {
  const router = Router();
  const student = [requireAuth, requireRole('student')];

  router.post(
    '/tests/:id/start',
    ...student,
    validate({ params: idParamsSchema }),
    controller.start,
  );
  router.put(
    '/attempts/:id/answers',
    ...student,
    validate({ params: idParamsSchema, body: answerBodySchema }),
    controller.saveAnswer,
  );
  router.post(
    '/attempts/:id/submit',
    ...student,
    validate({ params: idParamsSchema, body: submitBodySchema }),
    controller.submit,
  );

  // Results. "/attempts/me" must be registered before "/attempts/:id".
  router.get(
    '/attempts/me',
    ...student,
    validate({ query: historyQuerySchema }),
    controller.listMine,
  );
  router.get('/attempts/:id', ...student, validate({ params: idParamsSchema }), controller.review);

  router.get(
    '/tests/:id/attempts',
    requireAuth,
    requireRole('admin'),
    validate({ params: idParamsSchema, query: testAttemptsQuerySchema }),
    controller.listForTest,
  );
  return router;
}
