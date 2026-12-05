import type { LinkProps } from '@tanstack/react-router';

export interface NavItem {
  to: NonNullable<LinkProps['to']>;
  label: string;
  /** Active only on the exact path (dashboards), not on child paths. */
  exact?: boolean;
}

export const studentNav: NavItem[] = [
  { to: '/', label: 'Dashboard', exact: true },
  { to: '/courses', label: 'Courses' },
  { to: '/my-courses', label: 'My courses' },
  { to: '/tests', label: 'Tests' },
  { to: '/results', label: 'Results' },
];

export const adminNav: NavItem[] = [
  { to: '/admin', label: 'Dashboard', exact: true },
  { to: '/admin/courses', label: 'Courses' },
];
