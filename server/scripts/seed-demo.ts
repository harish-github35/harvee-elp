import mongoose from 'mongoose';
import { getEnv } from '../src/config/env.js';
import { configureMongoose } from '../src/lib/db.js';
import { passwordSchema } from '../src/modules/auth/auth.dto.js';
import { seedAdmin } from '../src/modules/auth/auth.service.js';
import { DEMO_STUDENTS, seedDemo } from './demo-seed.js';

async function main(): Promise<void> {
  const env = getEnv();
  const password = env.SEED_DEMO_PASSWORD;
  if (!password) throw new Error('SEED_DEMO_PASSWORD must be set in .env');
  const check = passwordSchema.safeParse(password);
  if (!check.success) {
    throw new Error(`SEED_DEMO_PASSWORD is invalid: ${check.error.issues[0]?.message}`);
  }

  configureMongoose();
  await mongoose.connect(env.MONGO_URI);
  try {
    // The demo needs an admin. Create the seed admin first if none exists yet.
    if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
      await seedAdmin({
        name: env.SEED_ADMIN_NAME,
        email: env.SEED_ADMIN_EMAIL,
        password: env.SEED_ADMIN_PASSWORD,
      });
    }
    const summary = await seedDemo(password);
    if (summary.result === 'exists') {
      console.log('Demo data already present. Nothing changed.');
      return;
    }
    console.log(
      `Demo data created: ${summary.students} students, ${summary.courses} courses, ${summary.tests} tests.`,
    );
    console.log('Demo students (password: SEED_DEMO_PASSWORD from .env):');
    for (const s of DEMO_STUDENTS) console.log(`  ${s.email}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
