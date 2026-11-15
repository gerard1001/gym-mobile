import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MemberLogin, MemberMe } from '@/shared';
import { api, setApiSession, setUnauthorizedHandler } from './api';
import { clearCards } from './cards';
import { clearQueryCache } from './query';
import { appMode, memberToken, selectedMember, type AppMode } from './storage';

export type AuthStatus =
  /** Reading storage. */
  | 'loading'
  /** No mode chosen yet: welcome screen. */
  | 'welcome'
  /** Member mode, not signed in. */
  | 'signedOut'
  /** Signed in, but must pick a gym first. */
  | 'needsGym'
  | 'signedIn'
  /** Staff mode (built in phase 3). */
  | 'staff';

interface AuthState {
  status: AuthStatus;
  memberId: string | null;
  chooseMode(mode: AppMode): Promise<void>;
  /** Back to the welcome screen ("I'm not a member"). */
  resetMode(): Promise<void>;
  /** After POST /member-auth/verify. */
  completeSignIn(login: MemberLogin): Promise<void>;
  /** POST /member-auth/select, then show that gym. */
  selectGym(memberId: string): Promise<MemberMe>;
  /** 403 MEMBER_REQUIRED / the saved gym is gone: show the gym picker. */
  requireGym(): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);

  // Keep the API client in step with the session before any child renders a query.
  setApiSession({ token, memberId });

  const forget = useCallback(async () => {
    setApiSession({ token: null, memberId: null });
    setToken(null);
    setMemberId(null);
    await Promise.all([memberToken.clear(), selectedMember.clear(), clearQueryCache(), clearCards()]);
  }, []);

  useEffect(() => {
    (async () => {
      const [mode, savedToken, savedMember] = await Promise.all([appMode.get(), memberToken.get(), selectedMember.get()]);
      if (mode === 'staff') return setStatus('staff');
      if (mode !== 'member') return setStatus('welcome');
      if (!savedToken) return setStatus('signedOut');
      setToken(savedToken);
      setMemberId(savedMember);
      setStatus(savedMember ? 'signedIn' : 'needsGym');
    })();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Session expired or this device was signed out from another one.
      void forget().then(() => setStatus('signedOut'));
    });
    return () => setUnauthorizedHandler(null);
  }, [forget]);

  const chooseMode = useCallback(async (mode: AppMode) => {
    await appMode.set(mode);
    setStatus(mode === 'staff' ? 'staff' : 'signedOut');
  }, []);

  const resetMode = useCallback(async () => {
    await forget();
    await appMode.clear();
    setStatus('welcome');
  }, [forget]);

  const selectGym = useCallback(async (id: string) => {
    const me = await api<MemberMe>('/member-auth/select', { body: { memberId: id }, memberId: null });
    await selectedMember.set(id);
    setApiSession({ memberId: id });
    setMemberId(id);
    setStatus('signedIn');
    return me;
  }, []);

  const completeSignIn = useCallback(async (login: MemberLogin) => {
    if (!login.token) throw new Error('The server did not send a token (is X-Client: mobile sent?)');
    await memberToken.set(login.token);
    setApiSession({ token: login.token, memberId: null });
    setToken(login.token);

    const chosen = login.selectedMemberId ?? (login.memberships.length === 1 ? login.memberships[0].memberId : null);
    if (chosen && login.memberships.length === 1 && !login.selectedMemberId) {
      // One gym: pick it for them.
      await api('/member-auth/select', { body: { memberId: chosen }, memberId: null }).catch(() => undefined);
    }
    if (chosen) {
      await selectedMember.set(chosen);
      setMemberId(chosen);
      setStatus('signedIn');
    } else {
      setStatus('needsGym');
    }
  }, []);

  const requireGym = useCallback(async () => {
    await selectedMember.clear();
    setApiSession({ memberId: null });
    setMemberId(null);
    setStatus('needsGym');
  }, []);

  const signOut = useCallback(async () => {
    // Tell the server (stops pushes for this device too); sign out locally even if offline.
    await api('/member-auth/logout', { method: 'POST' }).catch(() => undefined);
    await forget();
    setStatus('signedOut');
  }, [forget]);

  const value = useMemo<AuthState>(
    () => ({ status, memberId, chooseMode, resetMode, completeSignIn, selectGym, requireGym, signOut }),
    [status, memberId, chooseMode, resetMode, completeSignIn, selectGym, requireGym, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
