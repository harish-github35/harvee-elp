import mongoose from 'mongoose';
import { getEnv } from '../src/config/env.js';
import { configureMongoose } from '../src/lib/db.js';
import { passwordSchema } from '../src/modules/auth/auth.dto.js';
import { seedAdmin } from '../src/modules/auth/auth.service.js';

async function main(): Promise<void> {
  const env = getEnv();
  const { SEED_ADMIN_NAME: name, SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password } = env;
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env');
  }
  const check = passwordSchema.safeParse(password);
  if (!check.success) {
    throw new Error(`SEED_ADMIN_PASSWORD is invalid: ${check.error.issues[0]?.message}`);
  }

  configureMongoose();
  await mongoose.connect(env.MONGO_URI);
  try {
    const result = await seedAdmin({ name, email, password });
    console.log(
      result === 'created'
        ? `Admin created: ${email}`
        : 'An admin already exists. Nothing changed.',
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
