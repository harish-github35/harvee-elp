import type { CookieOptions } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { getEnv } from '../../config/env.js';

export const AUTH_COOKIE = 'token';

export function signToken(userId: string): { token: string; maxAgeMs: number } {
  const env = getEnv();
  const token = jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, maxAgeMs: exp * 1000 - Date.now() };
}

/** Returns the user id, or null for any invalid, expired or wrongly signed token. */
export function verifyToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, getEnv().JWT_SECRET, { algorithms: ['HS256'] });
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export function authCookieOptions(production: boolean, maxAgeMs?: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: production,
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}
