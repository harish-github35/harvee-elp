import type { RequestHandler } from 'express';
import { getEnv } from '../../config/env.js';
import { sendData } from '../../lib/respond.js';
import { toUserDto, type LoginInput, type RegisterInput } from './auth.dto.js';
import * as authService from './auth.service.js';
import { AUTH_COOKIE, authCookieOptions, signToken } from './token.js';

const isProduction = (): boolean => getEnv().NODE_ENV === 'production';

export const register: RequestHandler = async (req, res) => {
  const user = await authService.register(req.valid.body as RegisterInput);
  sendData(res, toUserDto(user), undefined, 201);
};

export const login: RequestHandler = async (req, res) => {
  const user = await authService.login(req.valid.body as LoginInput);
  const { token, maxAgeMs } = signToken(user.id as string);
  res.cookie(AUTH_COOKIE, token, authCookieOptions(isProduction(), maxAgeMs));
  sendData(res, toUserDto(user));
};

export const logout: RequestHandler = (_req, res) => {
  res.clearCookie(AUTH_COOKIE, authCookieOptions(isProduction()));
  res.status(204).end();
};

export const me: RequestHandler = (req, res) => {
  // requireAuth guarantees req.user
  sendData(res, toUserDto(req.user!));
};
