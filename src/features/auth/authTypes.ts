import type {
  AuthResult,
  AuthService,
  AuthSessionPayload,
  NormalizedAuthError,
} from '@/src/services/authService';
import type { User } from '@supabase/supabase-js';

export type AuthStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'password_recovery'
  | 'unverified'
  | 'profile_loading'
  | 'profile_error'
  | 'profile_unavailable'
  | 'onboarding'
  | 'authenticated';

export interface AuthUserSummary {
  id: string;
  email: string | null;
  emailConfirmedAt: string | null;
  isVerified: boolean;
}

/**
 * Redacted session summary for UI consumers; omits access and refresh tokens.
 */
export interface AuthSessionSummary {
  userId: string;
  expiresAt: number | null;
  tokenType: string;
}

export interface PlaceholderProfile {
  userId: string;
  onboardingCompleted: boolean | null;
}

export type ProfileBoundaryStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'unavailable'
  | 'error';

export interface AuthProfileState {
  status: ProfileBoundaryStatus;
  profile: PlaceholderProfile | null;
  error: NormalizedAuthError | null;
}

export type ProfileLoadOutcome =
  | { status: 'loaded'; profile: PlaceholderProfile }
  | { status: 'unavailable' }
  | { status: 'error'; error: NormalizedAuthError };

export type ProfileLoader = (userId: string) => Promise<ProfileLoadOutcome>;

export interface AuthContextValue {
  status: AuthStatus;
  session: AuthSessionSummary | null;
  user: AuthUserSummary | null;
  isVerified: boolean;
  isPasswordRecovery: boolean;
  profileState: AuthProfileState;
  error: NormalizedAuthError | null;
  signIn: (email: string, password: string) => Promise<AuthResult<AuthSessionPayload>>;
  signUp: (
    email: string,
    password: string,
    emailRedirectTo?: string
  ) => Promise<AuthResult<AuthSessionPayload>>;
  signOut: (scope?: 'local' | 'global' | 'others') => Promise<AuthResult<void>>;
  resetPasswordForEmail: (email: string, redirectTo: string) => Promise<AuthResult<void>>;
  updatePassword: (newPassword: string) => Promise<AuthResult<User | null>>;
  resendVerificationEmail: (email: string, redirectTo: string) => Promise<AuthResult<void>>;
  exchangeCodeForSession: (
    code: string,
    options?: { isPasswordRecovery?: boolean }
  ) => Promise<AuthResult<AuthSessionPayload>>;
  refreshSession: () => Promise<AuthResult<AuthSessionSummary | null>>;
  refreshProfile: () => void;
  clearError: () => void;
}

export interface AuthProviderDependencies {
  authService?: AuthService;
  registerAppStateRefresh?: () => () => void;
  profileLoader?: ProfileLoader;
}
