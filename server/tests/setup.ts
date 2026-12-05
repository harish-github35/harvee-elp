// Runs before every test file. Load .env if present, then force test-safe values.
try {
  process.loadEnvFile('.env');
} catch {
  // no .env (for example in CI): the defaults below are enough
}
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-only-secret-that-is-at-least-32-characters-long';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/harvee_elp';
