import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry.js';
// Each module registers its own paths on import.
import '../modules/auth/auth.openapi.js';
import '../modules/courses/course.openapi.js';
import '../modules/enrollments/enrollment.openapi.js';
import '../modules/tests/test.openapi.js';
import '../modules/attempts/attempt.openapi.js';
import '../modules/dashboard/dashboard.openapi.js';

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Harvee E-learning API',
      version: '0.1.0',
      description:
        'Success responses are `{ data, meta? }`. Errors are `{ error: { code, message, details? } }`. Auth uses an httpOnly cookie.',
    },
    servers: [{ url: 'http://localhost:5000' }],
  });
}
