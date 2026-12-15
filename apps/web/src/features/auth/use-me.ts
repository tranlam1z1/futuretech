import { meSchema } from '@futuretech/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';

export const ME_KEY = ['auth', 'me'];

/** The signed-in account as the server sees it. A 401 error means signed out. */
export const useMe = () =>
  useQuery({ queryKey: ME_KEY, queryFn: () => apiGet('/auth/me', meSchema), retry: false });

/** After sign-in, sign-out or a finished step: forget everything and ask again. */
export function useRefreshMe() {
  const client = useQueryClient();
  return () => client.resetQueries();
}
