/** All Query keys live here. Invalidate by prefix (see DECISIONS.md). */
export const queryKeys = {
  health: ['health'] as const,
  auth: { me: ['auth', 'me'] as const },
};
