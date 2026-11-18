import { useQuery } from '@tanstack/react-query';
import type { MeResponse, MemberCalendar, MemberGymEvent, MemberMe, PaymentClaim, Permission, PortalMe, PortalMessage, PortalPlan, PublicGymDetail, PublicGymPost, PublicGymPostCard } from '@/shared';
import { api } from './api';
import { useAuth } from './auth';

/** Query keys include the gym so switching gyms never shows the other gym's data. */
export const keys = {
  memberMe: ['member-auth', 'me'] as const,
  portal: (memberId: string | null) => ['portal', memberId] as const,
  portalMe: (memberId: string | null) => ['portal', memberId, 'me'] as const,
  events: (memberId: string | null) => ['portal', memberId, 'events'] as const,
  posts: (memberId: string | null) => ['portal', memberId, 'posts'] as const,
  calendar: (memberId: string | null, from: string, to: string) => ['portal', memberId, 'calendar', from, to] as const,
  plans: (memberId: string | null) => ['portal', memberId, 'plans'] as const,
  messages: (memberId: string | null) => ['portal', memberId, 'messages'] as const,
  publicGym: (slug: string) => ['public', 'gym', slug] as const,
};

export function useMemberMe() {
  return useQuery({ queryKey: keys.memberMe, queryFn: () => api<MemberMe>('/member-auth/me', { memberId: null }) });
}

/** A /portal/* GET for the chosen gym. */
function usePortal<T>(key: (memberId: string | null) => readonly unknown[], path: string) {
  const { memberId } = useAuth();
  return useQuery({ queryKey: key(memberId), queryFn: () => api<T>(path, { memberId }), enabled: !!memberId });
}

export const usePortalMe = () => usePortal<PortalMe>(keys.portalMe, '/portal/me');
export const useEvents = () => usePortal<MemberGymEvent[]>(keys.events, '/portal/events');
export const usePosts = () => usePortal<PublicGymPostCard[]>(keys.posts, '/portal/posts');

export function usePost(id: string) {
  const { memberId } = useAuth();
  return useQuery({
    queryKey: [...keys.posts(memberId), id],
    queryFn: () => api<PublicGymPost>(`/portal/posts/${id}`, { memberId }),
    enabled: !!memberId,
  });
}
export const usePlans = () => usePortal<PortalPlan[]>(keys.plans, '/portal/plans');
export const useMessages = () => usePortal<PortalMessage[]>(keys.messages, '/portal/messages');

export function useCalendar(from: string, to: string) {
  const { memberId } = useAuth();
  return useQuery({
    queryKey: keys.calendar(memberId, from, to),
    queryFn: () => api<MemberCalendar>(`/portal/calendar?from=${from}&to=${to}`, { memberId }),
    enabled: !!memberId,
  });
}

/** The gym's public page (class timetable). 404 when the gym is not listed: then there's none. */
export function usePublicGym(slug: string | undefined) {
  return useQuery({
    queryKey: keys.publicGym(slug ?? ''),
    queryFn: () => api<PublicGymDetail>(`/public/gyms/${encodeURIComponent(slug!)}`, { memberId: null }),
    enabled: !!slug,
    retry: false,
  });
}

/** The chosen gym's membership entry (slug, logo) from /member-auth/me. */
export function useCurrentMembership() {
  const { memberId } = useAuth();
  const me = useMemberMe();
  return me.data?.memberships.find((m) => m.memberId === memberId);
}

// ---------- Staff ----------

export const staffKeys = {
  me: ['auth', 'me'] as const,
  search: (q: string) => ['search', q] as const,
  now: ['attendance', 'now'] as const,
  claim: (id: string) => ['payment-claims', id] as const,
};

/** GET /auth/me: role, permissions, gyms. Cached, so it is there offline too. */
export function useStaffMe() {
  return useQuery({ queryKey: staffKeys.me, queryFn: () => api<MeResponse>('/auth/me'), staleTime: 5 * 60_000 });
}

export function useCan() {
  const me = useStaffMe();
  return (p: Permission) => !!me.data?.permissions.includes(p);
}

export function useClaim(id: string) {
  return useQuery({ queryKey: staffKeys.claim(id), queryFn: () => api<PaymentClaim>(`/payment-claims/${id}`), retry: false });
}
