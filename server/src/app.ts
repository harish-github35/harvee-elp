import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { Scalar } from '@scalar/express-api-reference';
import { generateOpenApiDocument } from './docs/openapi.js';
import { sendData } from './lib/respond.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { requireJson } from './middleware/requireJson.js';
import { createAttemptRouter } from './modules/attempts/attempt.routes.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCourseRouter } from './modules/courses/course.routes.js';
import { createEnrollmentRouter } from './modules/enrollments/enrollment.routes.js';
import { createTestRouter } from './modules/tests/test.routes.js';

export interface AppOptions {
  /** Global (300/15min) and login/register (10/15min) rate limits. Off by default so tests are not throttled. */
  rateLimit?: boolean;
  /** Reverse-proxy hops in front of Node (`TRUST_PROXY`). 0 = none. A count, never `true`. */
  trustProxy?: number;
  /** Serve Scalar at /api/docs. Never in production. */
  docs?: boolean;
  /** HTTP request logging (morgan, never logs bodies) and server-side error logging. */
  logging?: 'dev' | 'combined' | false;
  /** Seam for tests: mount extra routes before the 404 handler. */
  extraRoutes?: (app: Express) => void;
}

export function createApp(options: AppOptions = {}): Express {
  const { rateLimit = false, trustProxy = 0, docs = false, logging = false, extraRoutes } = options;
  const app = express();
  app.disable('x-powered-by');
  // Before the rate limiters, which key on req.ip.
  app.set('trust proxy', trustProxy);

  if (logging) app.use(morgan(logging));

  // Docs are mounted before helmet: Scalar loads its script from a CDN, which helmet's CSP blocks.
  if (docs) {
    const spec = generateOpenApiDocument();
    app.get('/api/docs/openapi.json', (_req, res) => {
      res.json(spec);
    });
    app.use('/api/docs', Scalar({ url: '/api/docs/openapi.json', pageTitle: 'Harvee ELP API' }));
  }

  app.use(helmet());
  if (rateLimit) {
    app.use('/api', globalLimiter());
  }

  app.use(express.json({ limit: '100kb' }));
  app.use(requireJson);
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    sendData(res, { status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter({ rateLimit }));

  app.use('/api/courses', createCourseRouter());
  app.use('/api', createEnrollmentRouter());
  app.use('/api', createTestRouter());
  app.use('/api', createAttemptRouter());
  app.use('/api/dashboard', createDashboardRouter());

  extraRoutes?.(app);

  app.use(notFoundHandler);
  app.use(createErrorHandler({ log: logging !== false }));
  return app;
}
