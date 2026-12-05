import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './attempt.controller.js';
import { answerBodySchema, idParamsSchema, submitBodySchema } from './attempt.dto.js';

/** Student routes for taking a test. Mounted at `/api`. */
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
  return router;
}
