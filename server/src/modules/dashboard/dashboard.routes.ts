import { Router } from 'express';
import { sendData } from '../../lib/respond.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import * as dashboardService from './dashboard.service.js';

export function createDashboardRouter(): Router {
  const router = Router();

  router.get('/admin', requireAuth, requireRole('admin'), async (_req, res) => {
    sendData(res, await dashboardService.adminDashboard());
  });

  router.get('/me', requireAuth, requireRole('student'), async (req, res) => {
    sendData(res, await dashboardService.studentDashboard(req.user!.id as string));
  });

  return router;
}
