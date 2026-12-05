import type { User } from '@/services/auth';

/** Only same-app paths: must start with `/`, never `//` or `/\` (protocol-relative). */
export function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return undefined;
  return value;
}

export function homeFor(user: Pick<User, 'role'>): '/' | '/admin' {
  return user.role === 'admin' ? '/admin' : '/';
}
