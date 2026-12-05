import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './course.controller.js';
import {
  createCourseBodySchema,
  idParamsSchema,
  listQuerySchema,
  statusBodySchema,
  updateCourseBodySchema,
} from './course.dto.js';

export function createCourseRouter(): Router {
  const router = Router();
  const admin = [requireAuth, requireRole('admin')];

  // Both roles. The service decides what each role may see.
  router.get('/', requireAuth, validate({ query: listQuerySchema }), controller.list);
  router.get('/:id', requireAuth, validate({ params: idParamsSchema }), controller.getOne);

  router.post('/', ...admin, validate({ body: createCourseBodySchema }), controller.create);
  router.patch(
    '/:id',
    ...admin,
    validate({ params: idParamsSchema, body: updateCourseBodySchema }),
    controller.update,
  );
  router.patch(
    '/:id/status',
    ...admin,
    validate({ params: idParamsSchema, body: statusBodySchema }),
    controller.setStatus,
  );
  router.delete('/:id', ...admin, validate({ params: idParamsSchema }), controller.remove);
  return router;
}
