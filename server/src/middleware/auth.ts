import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { AppError } from '../lib/errors.js';
import { AUTH_COOKIE, verifyToken } from '../modules/auth/token.js';
import { User, type Role, type UserDoc } from '../modules/auth/user.model.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `requireAuth`. Always loaded fresh from the database. */
    user?: UserDoc;
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[AUTH_COOKIE];
  const userId = typeof token === 'string' ? verifyToken(token) : null;
  if (!userId || !isValidObjectId(userId)) return next(AppError.unauthenticated());

  const user = await User.findById(userId);
  if (!user) return next(AppError.unauthenticated());

  req.user = user;
  next();
};

/** Use after `requireAuth`. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(AppError.unauthenticated());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    next();
  };
}
