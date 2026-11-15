import { useQuery } from '@tanstack/react-query';
import type { MemberMe, PortalMe } from '@/shared';
import { api } from './api';
import { useAuth } from './auth';

/** Query keys include the gym so switching gyms never shows the other gym's data. */
export const keys = {
  memberMe: ['member-auth', 'me'] as const,
  portalMe: (memberId: string | null) => ['portal', memberId, 'me'] as const,
};

export function useMemberMe() {
  return useQuery({ queryKey: keys.memberMe, queryFn: () => api<MemberMe>('/member-auth/me', { memberId: null }) });
}

export function usePortalMe() {
  const { memberId } = useAuth();
  return useQuery({
    queryKey: keys.portalMe(memberId),
    queryFn: () => api<PortalMe>('/portal/me', { memberId }),
    enabled: !!memberId,
  });
}
