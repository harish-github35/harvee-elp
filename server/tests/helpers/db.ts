import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import { getEnv } from '../../src/config/env.js';
import { configureMongoose } from '../../src/lib/db.js';

/** Connect to MONGO_URI_TEST and start the file from an empty database. Call once per test file. */
export function useTestDb(): void {
  beforeAll(async () => {
    const env = getEnv();
    if (!env.MONGO_URI_TEST) throw new Error('MONGO_URI_TEST is required to run DB tests');
    if (env.MONGO_URI_TEST === env.MONGO_URI) {
      throw new Error('MONGO_URI_TEST must differ from MONGO_URI (the test DB is wiped)');
    }
    configureMongoose();
    await mongoose.connect(env.MONGO_URI_TEST);
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

/** Empty every collection but keep the indexes. */
export async function clearCollections(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
}
