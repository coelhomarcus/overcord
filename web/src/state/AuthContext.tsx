import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { clearResourceCaches } from '@/shared/lib/resourceCache';
import { clearNotificationIcons } from '@/shared/notificationIcon';
import { confirmSignup, fetchMe, fetchSignupStatus, login as apiLogin, logout as apiLogout, register as apiRegister, verifyLoginCode } from '@/shared/api/api';
import type { ApiUser, LoginChallenge, PendingSignup, RegisterInput, SignedIn } from '@/shared/api/api';
import { clearAllDrafts } from '@/features/chat/conversationDrafts';
import { clearPendingShares } from '@/features/chat/pendingShare';
import { disablePush, restorePush } from '@/shared/pushNotifications';
import { clearAppBadge } from '@/features/notifications/appBadge';
import { saveNotificationsEnabled, setNotificationsModuleEnabled } from '@/shared/notifications';
import { forgetAccountPreferences, syncAccountPreferences } from '@/shared/preferences/accountPreferences';


type AuthStatus = 'loading' | 'anon' | 'authed';

/** Something about the account to tell the person once: on the sign-in screen after asking to delete it,
 * or in the app after a sign-in cancelled that. */
export type AccountNotice = { kind: 'deletionScheduled'; dueAt: string } | { kind: 'deletionCancelled' };

interface AuthContextValue {
  status: AuthStatus;
  user: ApiUser | null;
  /** null when signed in; a challenge when the account wants its emailed code first (`completeLogin`) */
  login: (username: string, password: string) => Promise<LoginChallenge | null>;
  completeLogin: (challenge: string, code: string) => Promise<void>;
  /** null when the account was created (and signed in); the sign-up waiting for its email otherwise */
  register: (input: RegisterInput) => Promise<PendingSignup | null>;
  /** The emailed code of this browser's sign-up: signs in to the new account. */
  confirmSignupCode: (code: string) => Promise<void>;
  /** Signs in when this browser's sign-up was confirmed (here or on another device); else what still waits,
   * or null when there is no sign-up. */
  checkSignup: () => Promise<PendingSignup | null | 'signedIn'>;
  logout: () => Promise<void>;
  /** The deletion was scheduled and the server already ended every session: leave like a logout. */
  leaveAfterDeletion: (dueAt: string) => Promise<void>;
  accountNotice: AccountNotice | null;
  clearAccountNotice: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<ApiUser | null>(null);
  const [accountNotice, setAccountNotice] = useState<AccountNotice | null>(null);
  const clearAccountNotice = useCallback(() => setAccountNotice(null), []);

  const refresh = useCallback(async () => {
    try {
      const { user: u, preferences } = await fetchMe();
      if (preferences !== undefined) void syncAccountPreferences(u.id, preferences);
      setUser(u);
      setStatus('authed');
    } catch {
      setUser(null);
      setStatus('anon');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (status === 'anon') void clearAppBadge();
  }, [status]);

  useEffect(() => {
    if (status !== 'authed' || !user) return;
    let current = true;
    const reconcile = () => {
      if (document.visibilityState === 'visible') void restorePush().catch(() => {});
    };
    reconcile();
    window.addEventListener('focus', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    let permissionStatus: PermissionStatus | null = null;
    if ('permissions' in navigator) {
      void navigator.permissions.query({ name: 'notifications' }).then((status) => {
        if (!current) return;
        permissionStatus = status;
        status.addEventListener('change', reconcile);
      }).catch(() => {});
    }
    return () => {
      current = false;
      window.removeEventListener('focus', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
      permissionStatus?.removeEventListener('change', reconcile);
    };
  }, [status, user]);

  const signIn = useCallback((result: SignedIn) => {
    // a session that expired never went through signOut: whatever was cached may be another account's
    clearResourceCaches();
    clearNotificationIcons();
    setAccountNotice(result.deletionCancelled ? { kind: 'deletionCancelled' } : null);
    setUser(result.user);
    setStatus('authed');
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await apiLogin(username, password);
    if ('twoFactor' in result) return result.twoFactor;
    signIn(result);
    return null;
  }, [signIn]);

  const completeLogin = useCallback(async (challenge: string, code: string) => {
    signIn(await verifyLoginCode(challenge, code));
  }, [signIn]);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await apiRegister(input);
    if ('confirmation' in result) return result.confirmation;
    signIn(result);
    return null;
  }, [signIn]);

  const confirmSignupCode = useCallback(async (code: string) => {
    const result = await confirmSignup({ code });
    // the code is only taken from the browser holding the sign-up, which the server always signs in
    if (!('user' in result)) throw new Error('signup confirmed without a session');
    signIn(result);
  }, [signIn]);

  const checkSignup = useCallback(async () => {
    const result = await fetchSignupStatus();
    if ('user' in result) {
      signIn(result);
      return 'signedIn' as const;
    }
    if (result.confirmation) return result.confirmation;
    // no sign-up left: another tab of this browser may have finished it (the link opened here) and signed in
    try {
      const { user: u, preferences } = await fetchMe();
      if (preferences !== undefined) void syncAccountPreferences(u.id, preferences);
      signIn({ user: u });
      return 'signedIn' as const;
    } catch {
      return null;
    }
  }, [signIn]);

  const signOut = useCallback(async (endSession: boolean) => {
    await clearAppBadge();
    try { await disablePush(); } catch { /* a revoked endpoint is removed after the next failed delivery */ }
    saveNotificationsEnabled(false);
    setNotificationsModuleEnabled(false);
    if (endSession) try { await apiLogout(); } catch {  }
    clearAllDrafts();
    clearPendingShares();
    forgetAccountPreferences();
    // profiles and relationships were read as this account
    clearResourceCaches();
    clearNotificationIcons();
    setUser(null);
    setStatus('anon');
  }, []);

  const logout = useCallback(() => signOut(true), [signOut]);

  const leaveAfterDeletion = useCallback(async (dueAt: string) => {
    await signOut(false);
    setAccountNotice({ kind: 'deletionScheduled', dueAt });
  }, [signOut]);

  return (
    <AuthContext.Provider value={{ status, user, login, completeLogin, register, confirmSignupCode, checkSignup, logout, leaveAfterDeletion, accountNotice, clearAccountNotice, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
