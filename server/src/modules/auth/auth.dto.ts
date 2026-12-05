import { z } from '../../lib/zod.js';
import type { UserDoc } from './user.model.js';

/** bcrypt only uses the first 72 bytes, so the limit is on bytes, not characters. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine((p) => Buffer.byteLength(p, 'utf8') <= 72, 'Password must be at most 72 characters')
  .refine((p) => /[A-Za-z]/.test(p), 'Password must contain a letter')
  .refine((p) => /\d/.test(p), 'Password must contain a digit');

// strictObject: an unknown key (such as `role`) is a 400.
export const registerBodySchema = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password: passwordSchema,
  })
  .openapi('RegisterRequest');

// Login only checks shape. Every wrong credential must be the same generic 401, never a 400.
export const loginBodySchema = z
  .strictObject({
    email: z.string().trim().toLowerCase().min(1).max(254),
    password: z.string().min(1).max(128),
  })
  .openapi('LoginRequest');

export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;

export const userDtoSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.enum(['admin', 'student']),
    createdAt: z.string(),
  })
  .openapi('User');

export type UserDto = z.infer<typeof userDtoSchema>;

/** Allow-list mapper: only these fields ever leave the server. */
export function toUserDto(user: UserDoc): UserDto {
  return {
    id: user.id as string,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
