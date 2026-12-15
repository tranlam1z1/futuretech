import { apiAction } from '../../lib/api-client';
import { useRefreshMe } from './use-me';

export function useSignOut() {
  const refresh = useRefreshMe();
  return async () => {
    // An already-dead session is as signed out as a fresh one.
    await apiAction('/auth/logout').catch(() => undefined);
    await refresh();
  };
}
