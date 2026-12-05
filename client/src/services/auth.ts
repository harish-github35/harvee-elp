import type { components } from '@/types/schema';

import { api, unwrap } from './api';
import { ApiError } from './errors';

export type User = components['schemas']['User'];
export type LoginInput = components['schemas']['LoginRequest'];
export type RegisterInput = components['schemas']['RegisterRequest'];

/** The signed-in user, or `null` when the session cookie is missing or invalid (401). */
export async function getMe(): Promise<User | null> {
  try {
    const { data } = await unwrap(api.GET('/api/auth/me'));
    return data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export async function login(body: LoginInput): Promise<User> {
  return (await unwrap(api.POST('/api/auth/login', { body }))).data;
}

export async function register(body: RegisterInput): Promise<User> {
  return (await unwrap(api.POST('/api/auth/register', { body }))).data;
}

export async function logout(): Promise<void> {
  const { response } = await api.POST('/api/auth/logout');
  if (!response.ok && response.status !== 401) {
    throw new ApiError(response.status, 'INTERNAL_ERROR', 'Could not sign out.');
  }
}
