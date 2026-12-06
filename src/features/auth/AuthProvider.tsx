import type { Session, User } from '@supabase/supabase-js';
import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { registerSupabaseAppStateRefresh } from '@/src/lib/supabase';
import {
  authService as defaultAuthService,
  normalizeAuthError,
  type AuthResult,
  type AuthSessionPayload,
  type NormalizedAuthError,
} from '@/src/services/authService';

import type {
  AuthContextValue,
  AuthProfileState,
  AuthProviderDependencies,
  AuthSessionSummary,
  AuthStatus,
  AuthUserSummary,
  ProfileLoader,
} from './authTypes';

export const AuthContext = createContext<AuthContextValue | null>(null);

const IDLE_PROFILE_STATE: AuthProfileState = {
  status: 'idle',
  profile: null,
  error: null,
};

/**
 * Default placeholder profile boundary while the Lovelle profile schema
 * and profileService are not yet defined. Never queries database tables and
 * never assumes onboarding completion.
 */
const defaultProfileLoader: ProfileLoader = async () => ({
  status: 'unavailable',
});

function toUserSummary(user: User | null | undefined): AuthUserSummary | null {
  if (!user) {
    return null;
  }

  const emailConfirmedAt = user.email_confirmed_at ?? null;
  return {
    id: user.id,
    email: user.email ?? null,
    emailConfirmedAt,
    isVerified: Boolean(emailConfirmedAt),
  };
}

function toSessionSummary(session: Session | null | undefined): AuthSessionSummary | null {
  if (!session?.user) {
    return null;
  }

  return {
    userId: session.user.id,
    expiresAt: session.expires_at ?? null,
    tokenType: session.token_type,
  };
}

export interface AuthProviderProps extends AuthProviderDependencies {
  children: React.ReactNode;
}

export function AuthProvider({
  children,
  authService = defaultAuthService,
  registerAppStateRefresh = registerSupabaseAppStateRefresh,
  profileLoader = defaultProfileLoader,
}: AuthProviderProps) {
  const [authInitialized, setAuthInitialized] = useState(false);
  const [session, setSession] = useState<AuthSessionSummary | null>(null);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [profileState, setProfileState] = useState<AuthProfileState>(IDLE_PROFILE_STATE);
  const [authError, setAuthError] = useState<NormalizedAuthError | null>(null);
  const [profileRefreshNonce, setProfileRefreshNonce] = useState(0);

  const isMountedRef = useRef(true);
  const authEpochRef = useRef(0);
  const activeUserIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);
  const authServiceRef = useRef(authService);
  const registerAppStateRefreshRef = useRef(registerAppStateRefresh);
  const profileLoaderRef = useRef(profileLoader);

  authServiceRef.current = authService;
  registerAppStateRefreshRef.current = registerAppStateRefresh;
  profileLoaderRef.current = profileLoader;

  const applySessionSynchronously = useCallback(
    (nextSession: Session | null, options?: { recovery?: boolean }) => {
      const nextUserId = nextSession?.user?.id ?? null;
      const userChanged = activeUserIdRef.current !== nextUserId;

      if (userChanged) {
        authEpochRef.current += 1;
        activeUserIdRef.current = nextUserId;
        setProfileState(IDLE_PROFILE_STATE);
      }

      setSession(toSessionSummary(nextSession));
      setUser(toUserSummary(nextSession?.user));

      if (options?.recovery !== undefined) {
        setIsPasswordRecovery(options.recovery);
      } else if (!nextSession || userChanged) {
        setIsPasswordRecovery(false);
      }

      initializedRef.current = true;
      setAuthInitialized(true);
    },
    []
  );

  // Effect 1: Synchronous auth subscription, AppState lifecycle, and initial session restoration.
  useEffect(() => {
    isMountedRef.current = true;
    initializedRef.current = false;
    const service = authServiceRef.current;

    let cleanupAppState: (() => void) | undefined;
    try {
      cleanupAppState = registerAppStateRefreshRef.current();
    } catch (err) {
      queueMicrotask(() => {
        if (isMountedRef.current) {
          setAuthError(normalizeAuthError(err));
        }
      });
    }

    let unsubscribeAuth: (() => void) | undefined;
    try {
      unsubscribeAuth = service.subscribeToAuthChanges((event, nextSession) => {
        if (!isMountedRef.current) {
          return;
        }

        if (event === 'SIGNED_OUT') {
          authEpochRef.current += 1;
          activeUserIdRef.current = null;
          initializedRef.current = true;
          setSession(null);
          setUser(null);
          setIsPasswordRecovery(false);
          setProfileState(IDLE_PROFILE_STATE);
          setAuthError(null);
          setAuthInitialized(true);
          return;
        }

        if (event === 'PASSWORD_RECOVERY') {
          authEpochRef.current += 1;
          applySessionSynchronously(nextSession, { recovery: true });
          return;
        }

        if (event === 'INITIAL_SESSION') {
          if (
            initializedRef.current &&
            activeUserIdRef.current === (nextSession?.user?.id ?? null)
          ) {
            return;
          }
          applySessionSynchronously(nextSession);
          return;
        }

        applySessionSynchronously(nextSession);
      });
    } catch (err) {
      queueMicrotask(() => {
        if (isMountedRef.current) {
          setAuthError(normalizeAuthError(err));
          initializedRef.current = true;
          setAuthInitialized(true);
        }
      });
    }

    const restoreEpoch = authEpochRef.current;

    void service.getSession().then((result) => {
      if (
        !isMountedRef.current ||
        initializedRef.current ||
        authEpochRef.current !== restoreEpoch
      ) {
        return;
      }

      if (!result.ok) {
        setAuthError(result.error);
        applySessionSynchronously(null);
        return;
      }

      applySessionSynchronously(result.data);
    });

    return () => {
      isMountedRef.current = false;
      unsubscribeAuth?.();
      cleanupAppState?.();
    };
  }, [applySessionSynchronously]);

  // Effect 2: Resolve profile boundary outside the GoTrue auth-state callback.
  const userId = user?.id ?? null;
  const isVerified = user?.isVerified ?? false;

  useEffect(() => {
    if (!authInitialized || !userId || !isVerified || isPasswordRecovery) {
      return;
    }

    const requestEpoch = ++authEpochRef.current;
    const targetUserId = userId;

    void Promise.resolve().then(async () => {
      if (
        !isMountedRef.current ||
        authEpochRef.current !== requestEpoch ||
        activeUserIdRef.current !== targetUserId
      ) {
        return;
      }

      setProfileState({ status: 'loading', profile: null, error: null });

      try {
        const outcome = await profileLoaderRef.current(targetUserId);
        if (
          !isMountedRef.current ||
          authEpochRef.current !== requestEpoch ||
          activeUserIdRef.current !== targetUserId
        ) {
          return;
        }

        if (outcome.status === 'loaded') {
          setProfileState({
            status: 'loaded',
            profile: outcome.profile,
            error: null,
          });
        } else if (outcome.status === 'unavailable') {
          setProfileState({
            status: 'unavailable',
            profile: null,
            error: null,
          });
        } else {
          setProfileState({
            status: 'error',
            profile: null,
            error: outcome.error,
          });
        }
      } catch (err) {
        if (
          !isMountedRef.current ||
          authEpochRef.current !== requestEpoch ||
          activeUserIdRef.current !== targetUserId
        ) {
          return;
        }

        setProfileState({
          status: 'error',
          profile: null,
          error: normalizeAuthError(err),
        });
      }
    });
  }, [authInitialized, userId, isVerified, isPasswordRecovery, profileRefreshNonce]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult<AuthSessionPayload>> => {
      setAuthError(null);
      const result = await authService.signIn(email, password);
      if (!result.ok) {
        setAuthError(result.error);
      } else if (result.data.session) {
        applySessionSynchronously(result.data.session, { recovery: false });
      }
      return result;
    },
    [authService, applySessionSynchronously]
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      emailRedirectTo?: string
    ): Promise<AuthResult<AuthSessionPayload>> => {
      setAuthError(null);
      const result = await authService.signUp(email, password, emailRedirectTo);
      if (!result.ok) {
        setAuthError(result.error);
      } else if (result.data.session) {
        applySessionSynchronously(result.data.session, { recovery: false });
      }
      return result;
    },
    [authService, applySessionSynchronously]
  );

  const signOut = useCallback(
    async (scope: 'local' | 'global' | 'others' = 'local'): Promise<AuthResult<void>> => {
      authEpochRef.current += 1;
      activeUserIdRef.current = null;
      setSession(null);
      setUser(null);
      setIsPasswordRecovery(false);
      setProfileState(IDLE_PROFILE_STATE);
      setAuthError(null);

      const result = await authService.signOut(scope);
      if (!result.ok) {
        setAuthError(result.error);
      }
      return result;
    },
    [authService]
  );

  const resetPasswordForEmail = useCallback(
    async (email: string, redirectTo: string): Promise<AuthResult<void>> => {
      setAuthError(null);
      const result = await authService.resetPasswordForEmail(email, redirectTo);
      if (!result.ok) {
        setAuthError(result.error);
      }
      return result;
    },
    [authService]
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthResult<User | null>> => {
      setAuthError(null);
      const result = await authService.updatePassword(newPassword);
      if (!result.ok) {
        setAuthError(result.error);
        return result;
      }

      if (isMountedRef.current) {
        setIsPasswordRecovery(false);
        if (result.data) {
          setUser(toUserSummary(result.data));
        }
      }

      return result;
    },
    [authService]
  );

  const resendVerificationEmail = useCallback(
    async (email: string, redirectTo: string): Promise<AuthResult<void>> => {
      setAuthError(null);
      const result = await authService.resendVerificationEmail(email, redirectTo);
      if (!result.ok) {
        setAuthError(result.error);
      }
      return result;
    },
    [authService]
  );

  const exchangeCodeForSession = useCallback(
    async (
      code: string,
      options?: { isPasswordRecovery?: boolean }
    ): Promise<AuthResult<AuthSessionPayload>> => {
      setAuthError(null);
      if (options?.isPasswordRecovery) {
        setIsPasswordRecovery(true);
      }

      const result = await authService.exchangeCodeForSession(code);
      if (!result.ok) {
        if (options?.isPasswordRecovery && !activeUserIdRef.current) {
          setIsPasswordRecovery(false);
        }
        setAuthError(result.error);
        return result;
      }

      if (result.data.session) {
        applySessionSynchronously(result.data.session, {
          recovery: Boolean(options?.isPasswordRecovery),
        });
      }

      return result;
    },
    [authService, applySessionSynchronously]
  );

  const refreshSession = useCallback(async (): Promise<
    AuthResult<AuthSessionSummary | null>
  > => {
    const requestEpoch = ++authEpochRef.current;
    const result = await authService.getSession();

    if (!isMountedRef.current || authEpochRef.current !== requestEpoch) {
      return {
        ok: true,
        data: session,
        error: null,
      };
    }

    if (!result.ok) {
      setAuthError(result.error);
      return result;
    }

    applySessionSynchronously(result.data);
    return {
      ok: true,
      data: toSessionSummary(result.data),
      error: null,
    };
  }, [authService, applySessionSynchronously, session]);

  const refreshProfile = useCallback(() => {
    setProfileRefreshNonce((n) => n + 1);
  }, []);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  const status: AuthStatus = useMemo(() => {
    if (!authInitialized) {
      return 'initializing';
    }
    if (!session || !user) {
      return 'unauthenticated';
    }
    if (isPasswordRecovery) {
      return 'password_recovery';
    }
    if (!user.isVerified) {
      return 'unverified';
    }
    if (profileState.status === 'loading' || profileState.status === 'idle') {
      return 'profile_loading';
    }
    if (profileState.status === 'error') {
      return 'profile_error';
    }
    if (profileState.status === 'unavailable') {
      return 'profile_unavailable';
    }
    if (profileState.profile?.onboardingCompleted === true) {
      return 'authenticated';
    }
    return 'onboarding';
  }, [authInitialized, session, user, isPasswordRecovery, profileState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      isVerified,
      isPasswordRecovery,
      profileState,
      error: authError ?? profileState.error,
      signIn,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      resendVerificationEmail,
      exchangeCodeForSession,
      refreshSession,
      refreshProfile,
      clearError,
    }),
    [
      status,
      session,
      user,
      isVerified,
      isPasswordRecovery,
      profileState,
      authError,
      signIn,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      resendVerificationEmail,
      exchangeCodeForSession,
      refreshSession,
      refreshProfile,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
