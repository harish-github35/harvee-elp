import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = { MONGO_URI: 'mongodb://localhost:27017/x', JWT_SECRET: 'a'.repeat(32) };

describe('loadEnv', () => {
  it('throws when JWT_SECRET is missing', () => {
    expect(() => loadEnv({ MONGO_URI: valid.MONGO_URI })).toThrow(/JWT_SECRET/);
  });
  it('throws when JWT_SECRET is shorter than 32 characters', () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });
  it('applies defaults for a valid config', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(5000);
    expect(env.NODE_ENV).toBe('development');
  });
});
