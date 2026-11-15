import { useEffect } from 'react';
import { isApiError } from './api';
import { useAuth } from './auth';

/** The saved gym is no longer theirs (403 MEMBER_REQUIRED / NOT_YOUR_MEMBERSHIP): open the gym picker. */
export function useGymGuard(error: unknown) {
  const { requireGym } = useAuth();
  useEffect(() => {
    if (isApiError(error) && error.status === 403 && (error.code === 'MEMBER_REQUIRED' || error.code === 'NOT_YOUR_MEMBERSHIP')) {
      void requireGym();
    }
  }, [error, requireGym]);
}
