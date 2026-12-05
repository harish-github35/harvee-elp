import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

import { getMe, logout } from '@/services/auth';
import { queryKeys } from '@/services/queryKeys';

/** `['auth','me']`: the signed-in user or `null`. Ensured by the root route's beforeLoad. */
export const meQuery = queryOptions({ queryKey: queryKeys.auth.me, queryFn: getMe });

/** The signed-in user inside a guarded layout (the guard already made sure it exists). */
export function useUser() {
  const { data } = useSuspenseQuery(meQuery);
  if (!data) throw new Error('useUser called outside a signed-in layout');
  return data;
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.clear();
      queryClient.setQueryData(queryKeys.auth.me, null);
      await navigate({ to: '/login' });
      toast.success('Signed out');
    },
    onError: (err) => toast.error(err.message),
  });
}
