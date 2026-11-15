import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './api';

const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Show cached data right away, refresh in the background.
      staleTime: 30_000,
      gcTime: 7 * DAY,
      retry: (count, e) => (isApiError(e) && !e.isNetwork && e.status < 500 ? false : count < 2),
      networkMode: 'offlineFirst',
    },
    mutations: { retry: false, networkMode: 'always' },
  },
});

/** Cached answers survive app restarts, so Home shows something offline. */
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'gympin.query-cache' });

export const PERSIST_MAX_AGE = 7 * DAY;

/** Forget everything cached (sign-out: the next person must not see it). */
export async function clearQueryCache() {
  queryClient.clear();
  await persister.removeClient();
}
