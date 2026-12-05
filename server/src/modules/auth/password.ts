import bcrypt from 'bcryptjs';
import { getEnv } from '../../config/env.js';

export const BCRYPT_COST_PRODUCTION = 12;
const BCRYPT_COST_TEST = 4; // keeps the test suite fast; never used outside NODE_ENV=test

export function bcryptCost(nodeEnv: string): number {
  return nodeEnv === 'test' ? BCRYPT_COST_TEST : BCRYPT_COST_PRODUCTION;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, bcryptCost(getEnv().NODE_ENV));
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

let dummyHash: Promise<string> | undefined;

/** Compare against a throwaway hash so "unknown email" takes as long as "wrong password". */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword('dummy-password-1');
  await bcrypt.compare(password, await dummyHash);
}
