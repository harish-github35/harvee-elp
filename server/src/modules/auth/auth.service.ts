import { AppError } from '../../lib/errors.js';
import type { LoginInput, RegisterInput } from './auth.dto.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password.js';
import { User, type UserDoc } from './user.model.js';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

/** Public registration always creates a student. */
export async function register(input: RegisterInput): Promise<UserDoc> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'student',
    });
  } catch (err) {
    if (isDuplicateKey(err)) throw AppError.conflict('Email is already registered');
    throw err;
  }
}

/** Every failure is the same generic 401. */
export async function login(input: LoginInput): Promise<UserDoc> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    await burnPasswordCheck(input.password);
    throw AppError.unauthenticated('Invalid email or password');
  }
  if (!(await verifyPassword(input.password, user.passwordHash))) {
    throw AppError.unauthenticated('Invalid email or password');
  }
  return user;
}

export interface SeedAdminInput {
  name: string;
  email: string;
  password: string;
}

/** Idempotent. The only admin comes from here; if any admin exists, nothing changes. */
export async function seedAdmin(input: SeedAdminInput): Promise<'created' | 'exists'> {
  if (await User.exists({ role: 'admin' })) return 'exists';
  const passwordHash = await hashPassword(input.password);
  await User.create({
    name: input.name,
    email: input.email.trim().toLowerCase(),
    passwordHash,
    role: 'admin',
  });
  return 'created';
}
