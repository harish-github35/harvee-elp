import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './enrollment.controller.js';
import { enrollBodySchema, idParamsSchema, listEnrolledQuerySchema } from './enrollment.dto.js';

/** Mounted at `/api`, because it serves both `/enrollments/*` and `/courses/:id/enrollments`. */
export function createEnrollmentRouter(): Router {
  const router = Router();

  router.post(
    '/enrollments',
    requireAuth,
    requireRole('student'),
    validate({ body: enrollBodySchema }),
    controller.enroll,
  );
  router.get('/enrollments/me', requireAuth, requireRole('student'), controller.listMine);
  router.get(
    '/courses/:id/enrollments',
    requireAuth,
    requireRole('admin'),
    validate({ params: idParamsSchema, query: listEnrolledQuerySchema }),
    controller.listForCourse,
  );
  return router;
}
