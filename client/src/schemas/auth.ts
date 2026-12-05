import { z } from 'zod';

/** Mirrors the server's auth rules (server/src/modules/auth/auth.dto.ts). */
export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').max(254),
  password: z.string().min(1, 'Enter your password').max(128),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine((p) => new TextEncoder().encode(p).length <= 72, 'Password must be at most 72 characters')
  .refine((p) => /[A-Za-z]/.test(p), 'Password must contain a letter')
  .refine((p) => /\d/.test(p), 'Password must contain a digit');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100, 'At most 100 characters'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email').max(254)),
  password: passwordSchema,
});
export type RegisterValues = z.infer<typeof registerSchema>;
