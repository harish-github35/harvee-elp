import mongoose from 'mongoose';
import { createApp } from './app.js';
import { getEnv } from './config/env.js';
import { configureMongoose } from './lib/db.js';

async function main(): Promise<void> {
  const env = getEnv();
  configureMongoose();
  await mongoose.connect(env.MONGO_URI);
  const production = env.NODE_ENV === 'production';
  const app = createApp({
    rateLimit: true,
    trustProxy: env.TRUST_PROXY,
    docs: !production,
    logging: production ? 'combined' : 'dev',
  });
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
    if (!production) console.log(`API docs: http://localhost:${env.PORT}/api/docs`);
  });
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
