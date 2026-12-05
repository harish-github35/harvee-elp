import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  MONGO_URI_TEST: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  // Number of reverse proxies between the client and Node (0 = none). Never `true`.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  // Only read by `npm run seed`, which checks them itself.
  SEED_ADMIN_NAME: z.string().min(1).default('Admin'),
  SEED_ADMIN_EMAIL: z.string().min(1).optional(),
  SEED_ADMIN_PASSWORD: z.string().min(1).optional(),
  // Only read by `npm run seed:demo`: the password of the demo students.
  SEED_DEMO_PASSWORD: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return parsed.data;
}

let cached: Env | undefined;

/** The validated environment, loaded once. Throws (fails fast) if it is invalid. */
export function getEnv(): Env {
  cached ??= loadEnv();
  return cached;
}
