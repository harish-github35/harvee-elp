import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './test.controller.js';
import {
  activeBodySchema,
  createTestBodySchema,
  listTestsQuerySchema,
  questionBodySchema,
  questionParamsSchema,
  testIdParamsSchema,
  updateTestBodySchema,
} from './test.dto.js';

/** Test routes: admin management plus the student's list. Mounted at `/api`. */
export function createTestRouter(): Router {
  const router = Router();
  const admin = [requireAuth, requireRole('admin')];

  // Student: active tests in my enrolled, enabled courses.
  router.get(
    '/tests',
    requireAuth,
    requireRole('student'),
    validate({ query: listTestsQuerySchema }),
    controller.listForStudent,
  );

  router.post(
    '/courses/:id/tests',
    ...admin,
    validate({ params: testIdParamsSchema, body: createTestBodySchema }),
    controller.create,
  );
  router.get(
    '/courses/:id/tests',
    ...admin,
    validate({ params: testIdParamsSchema, query: listTestsQuerySchema }),
    controller.listForCourse,
  );

  router.get('/tests/:id', ...admin, validate({ params: testIdParamsSchema }), controller.getOne);
  router.patch(
    '/tests/:id',
    ...admin,
    validate({ params: testIdParamsSchema, body: updateTestBodySchema }),
    controller.update,
  );
  router.patch(
    '/tests/:id/active',
    ...admin,
    validate({ params: testIdParamsSchema, body: activeBodySchema }),
    controller.setActive,
  );
  router.delete(
    '/tests/:id',
    ...admin,
    validate({ params: testIdParamsSchema }),
    controller.remove,
  );

  router.post(
    '/tests/:id/questions',
    ...admin,
    validate({ params: testIdParamsSchema, body: questionBodySchema }),
    controller.addQuestion,
  );
  router.put(
    '/tests/:id/questions/:questionId',
    ...admin,
    validate({ params: questionParamsSchema, body: questionBodySchema }),
    controller.replaceQuestion,
  );
  router.delete(
    '/tests/:id/questions/:questionId',
    ...admin,
    validate({ params: questionParamsSchema }),
    controller.removeQuestion,
  );
  return router;
}
