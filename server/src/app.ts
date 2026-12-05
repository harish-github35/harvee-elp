import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { Scalar } from '@scalar/express-api-reference';
import { generateOpenApiDocument } from './docs/openapi.js';
import { sendData } from './lib/respond.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authLimiter, globalLimiter } from './middleware/rateLimit.js';
import { requireJson } from './middleware/requireJson.js';

export interface AppOptions {
  /** Auth (10/15min) and global rate limits. Off by default so tests are not throttled. */
  rateLimit?: boolean;
  /** Serve Scalar at /api/docs. Never in production. */
  docs?: boolean;
  /** HTTP request logging (morgan, never logs bodies) and server-side error logging. */
  logging?: 'dev' | 'combined' | false;
  /** Seam for tests: mount extra routes before the 404 handler. */
  extraRoutes?: (app: Express) => void;
}

export function createApp(options: AppOptions = {}): Express {
  const { rateLimit = false, docs = false, logging = false, extraRoutes } = options;
  const app = express();
  app.disable('x-powered-by');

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
    app.use('/api/auth', authLimiter());
  }

  app.use(express.json({ limit: '100kb' }));
  app.use(requireJson);

  app.get('/api/health', (_req, res) => {
    sendData(res, { status: 'ok' });
  });

  extraRoutes?.(app);

  app.use(notFoundHandler);
  app.use(createErrorHandler({ log: logging !== false }));
  return app;
}
