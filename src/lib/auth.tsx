import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LoginResponse, MemberLogin, MemberMe } from '@/shared';
import { api, setApiSession, setUnauthorizedHandler } from './api';
import { clearCards } from './cards';
import { clearDoorData } from './door-store';
import { clearQueryCache } from './query';
import { appMode, memberToken, selectedMember, staffToken, type AppMode } from './storage';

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
  /** Staff mode. */
  | 'staffSignedOut'
  | 'staffSignedIn';

interface AuthState {
  status: AuthStatus;
  memberId: string | null;
  chooseMode(mode: AppMode): Promise<void>;
  /** Back to the welcome screen (from a sign-in screen). Keeps unsent door check-ins. */
  resetMode(): Promise<void>;
  /** After POST /member-auth/verify. */
  completeSignIn(login: MemberLogin): Promise<void>;
  /** After POST /auth/login. */
  completeStaffSignIn(login: LoginResponse): Promise<void>;
  /** POST /member-auth/select, then show that gym. */
  selectGym(memberId: string): Promise<MemberMe>;
  /** 403 MEMBER_REQUIRED / the saved gym is gone: show the gym picker. */
  requireGym(): Promise<void>;
  /** Member or staff, whichever is signed in. */
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const staff = status === 'staffSignedIn' || status === 'staffSignedOut';

  // Keep the API client in step with the session before any child renders a query.
  setApiSession({ token, memberId });

  /** Forget everything on this phone: tokens, cached answers, cards, the door list and queue. */
  const forget = useCallback(async (keepDoorQueue = false) => {
    setApiSession({ token: null, memberId: null });
    setToken(null);
    setMemberId(null);
    await Promise.all([memberToken.clear(), staffToken.clear(), selectedMember.clear(), clearQueryCache(), clearCards(), clearDoorData(keepDoorQueue)]);
  }, []);

  useEffect(() => {
    (async () => {
      const [mode, savedMember] = await Promise.all([appMode.get(), selectedMember.get()]);
      if (mode === 'staff') {
        const t = await staffToken.get();
        if (!t) return setStatus('staffSignedOut');
        setToken(t);
        // Works offline: the door runs from the saved list.
        return setStatus('staffSignedIn');
      }
      if (mode !== 'member') return setStatus('welcome');
      const t = await memberToken.get();
      if (!t) return setStatus('signedOut');
      setToken(t);
      setMemberId(savedMember);
      setStatus(savedMember ? 'signedIn' : 'needsGym');
    })().catch((e) => {
      // Never hang on the spinner if the phone's storage can't be read: start from the welcome screen.
      console.warn('[auth] could not read the saved session', e);
      setStatus('welcome');
    });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Session expired or this device was signed out from another one.
      void forget(true).then(() => setStatus(staff ? 'staffSignedOut' : 'signedOut'));
    });
    return () => setUnauthorizedHandler(null);
  }, [forget, staff]);

  const chooseMode = useCallback(async (mode: AppMode) => {
    await appMode.set(mode);
    setStatus(mode === 'staff' ? 'staffSignedOut' : 'signedOut');
  }, []);

  const resetMode = useCallback(async () => {
    await forget(true);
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

  const completeStaffSignIn = useCallback(async (login: LoginResponse) => {
    if (!login.token) throw new Error('The server did not send a token (is X-Client: mobile sent?)');
    await staffToken.set(login.token);
    setApiSession({ token: login.token, memberId: null });
    setToken(login.token);
    setStatus('staffSignedIn');
  }, []);

  const requireGym = useCallback(async () => {
    await selectedMember.clear();
    setApiSession({ memberId: null });
    setMemberId(null);
    setStatus('needsGym');
  }, []);

  const signOut = useCallback(async () => {
    // Tell the server (stops pushes for this device too); sign out locally even if offline.
    await api(staff ? '/auth/logout' : '/member-auth/logout', { method: 'POST', timeoutMs: 8000 }).catch(() => undefined);
    await forget(false);
    setStatus(staff ? 'staffSignedOut' : 'signedOut');
  }, [forget, staff]);

  const value = useMemo<AuthState>(
    () => ({ status, memberId, chooseMode, resetMode, completeSignIn, completeStaffSignIn, selectGym, requireGym, signOut }),
    [status, memberId, chooseMode, resetMode, completeSignIn, completeStaffSignIn, selectGym, requireGym, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
