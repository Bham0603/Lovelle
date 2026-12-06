import {
  type AuthChangeEvent,
  type AuthError,
  isAuthApiError,
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';

import { EnvValidationError } from '@/src/lib/env';
import { SecureStorageError } from '@/src/lib/storage';
import { getSupabaseClient } from '@/src/lib/supabase';

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_ALREADY_REGISTERED'
  | 'INVALID_EMAIL'
  | 'WEAK_PASSWORD'
  | 'EMAIL_NOT_VERIFIED'
  | 'RATE_LIMITED'
  | 'EXPIRED_OR_USED_LINK'
  | 'NETWORK_ERROR'
  | 'SESSION_MISSING'
  | 'STORAGE_ERROR'
  | 'CONFIGURATION_ERROR'
  | 'VALIDATION_ERROR'
  | 'UNEXPECTED_ERROR';

export interface NormalizedAuthError {
  code: AuthErrorCode;
  message: string;
  providerCode?: string;
  status?: number;
}

export type AuthResult<T = void> =
  | { ok: true; data: T; error: null }
  | { ok: false; data: null; error: NormalizedAuthError };

export interface AuthSessionPayload {
  user: User | null;
  session: Session | null;
}

export type AuthChangeCallback = (
  event: AuthChangeEvent,
  session: Session | null
) => void;

export interface AuthService {
  signUp: (
    email: string,
    password: string,
    emailRedirectTo?: string
  ) => Promise<AuthResult<AuthSessionPayload>>;
  signIn: (email: string, password: string) => Promise<AuthResult<AuthSessionPayload>>;
  signOut: (scope?: 'local' | 'global' | 'others') => Promise<AuthResult<void>>;
  getSession: () => Promise<AuthResult<Session | null>>;
  resetPasswordForEmail: (
    email: string,
    redirectTo: string
  ) => Promise<AuthResult<void>>;
  updatePassword: (newPassword: string) => Promise<AuthResult<User | null>>;
  resendVerificationEmail: (
    email: string,
    redirectTo: string
  ) => Promise<AuthResult<void>>;
  exchangeCodeForSession: (code: string) => Promise<AuthResult<AuthSessionPayload>>;
  subscribeToAuthChanges: (callback: AuthChangeCallback) => () => void;
}

const PROVIDER_CODE_MAP: Record<string, { code: AuthErrorCode; message: string }> = {
  invalid_credentials: {
    code: 'INVALID_CREDENTIALS',
    message: 'Email or password is incorrect.',
  },
  user_already_exists: {
    code: 'EMAIL_ALREADY_REGISTERED',
    message: 'An account with this email already exists.',
  },
  email_exists: {
    code: 'EMAIL_ALREADY_REGISTERED',
    message: 'An account with this email already exists.',
  },
  email_address_invalid: {
    code: 'INVALID_EMAIL',
    message: 'Please enter a valid email address.',
  },
  validation_failed: {
    code: 'INVALID_EMAIL',
    message: 'Please check your input and try again.',
  },
  weak_password: {
    code: 'WEAK_PASSWORD',
    message: 'Please choose a stronger password.',
  },
  email_not_confirmed: {
    code: 'EMAIL_NOT_VERIFIED',
    message: 'Please verify your email address before continuing.',
  },
  over_request_rate_limit: {
    code: 'RATE_LIMITED',
    message: 'Too many attempts. Please wait a moment and try again.',
  },
  over_email_send_rate_limit: {
    code: 'RATE_LIMITED',
    message: 'Too many emails requested. Please wait a moment before trying again.',
  },
  otp_expired: {
    code: 'EXPIRED_OR_USED_LINK',
    message: 'This verification or reset link has expired or was already used.',
  },
  flow_state_expired: {
    code: 'EXPIRED_OR_USED_LINK',
    message: 'This link has expired. Please request a new one.',
  },
  flow_state_not_found: {
    code: 'EXPIRED_OR_USED_LINK',
    message: 'This link is no longer valid or was opened on a different device.',
  },
  bad_code_verifier: {
    code: 'EXPIRED_OR_USED_LINK',
    message: 'This link could not be verified on this device. Please request a new one.',
  },
  session_not_found: {
    code: 'SESSION_MISSING',
    message: 'Your session has ended. Please sign in again.',
  },
  session_expired: {
    code: 'SESSION_MISSING',
    message: 'Your session has expired. Please sign in again.',
  },
  refresh_token_not_found: {
    code: 'SESSION_MISSING',
    message: 'Your session could not be restored. Please sign in again.',
  },
};

function mapMessageToError(
  rawMessage: string,
  status?: number
): { code: AuthErrorCode; message: string } | null {
  const msg = rawMessage.toLowerCase();

  if (status === 429 || msg.includes('rate limit') || msg.includes('too many requests')) {
    return {
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait a moment and try again.',
    };
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect.',
    };
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return {
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'An account with this email already exists.',
    };
  }
  if (msg.includes('email not confirmed') || msg.includes('not confirmed')) {
    return {
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Please verify your email address before continuing.',
    };
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return {
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
    };
  }
  if (msg.includes('weak password') || msg.includes('password should be')) {
    return {
      code: 'WEAK_PASSWORD',
      message: 'Please choose a stronger password.',
    };
  }
  if (
    msg.includes('expired') ||
    msg.includes('already used') ||
    msg.includes('code verifier') ||
    msg.includes('flow state')
  ) {
    return {
      code: 'EXPIRED_OR_USED_LINK',
      message: 'This link has expired or was already used. Please request a new one.',
    };
  }
  if (msg.includes('auth session missing') || msg.includes('session missing')) {
    return {
      code: 'SESSION_MISSING',
      message: 'No active session was found. Please sign in again.',
    };
  }
  if (
    msg.includes('network') ||
    msg.includes('fetch failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('timed out')
  ) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Network connection failed. Please check your internet and try again.',
    };
  }

  return null;
}

export function normalizeAuthError(error: unknown): NormalizedAuthError {
  if (error instanceof SecureStorageError) {
    return {
      code: 'STORAGE_ERROR',
      message: 'Unable to access secure session storage on this device.',
      providerCode: error.code,
    };
  }

  if (error instanceof EnvValidationError) {
    return {
      code: 'CONFIGURATION_ERROR',
      message: 'Authentication service configuration is incomplete.',
      providerCode: error.code,
    };
  }

  if (isAuthRetryableFetchError(error)) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the authentication service. Please check your connection.',
      status: error.status,
    };
  }

  if (isAuthApiError(error) || (typeof error === 'object' && error !== null && 'message' in error)) {
    const authErr = error as Partial<AuthError> & { message?: unknown };
    const providerCode = typeof authErr.code === 'string' ? authErr.code : undefined;
    const status = typeof authErr.status === 'number' ? authErr.status : undefined;
    const rawMessage = typeof authErr.message === 'string' ? authErr.message : '';

    if (providerCode && PROVIDER_CODE_MAP[providerCode]) {
      const mapped = PROVIDER_CODE_MAP[providerCode];
      return {
        code: mapped.code,
        message: mapped.message,
        providerCode,
        status,
      };
    }

    const fallback = mapMessageToError(rawMessage, status);
    if (fallback) {
      return {
        ...fallback,
        providerCode,
        status,
      };
    }

    return {
      code: 'UNEXPECTED_ERROR',
      message: 'Something went wrong during authentication. Please try again.',
      providerCode,
      status,
    };
  }

  return {
    code: 'UNEXPECTED_ERROR',
    message: 'An unexpected authentication error occurred. Please try again.',
  };
}

function ok<T>(data: T): AuthResult<T> {
  return { ok: true, data, error: null };
}

function fail<T = never>(error: NormalizedAuthError): AuthResult<T> {
  return { ok: false, data: null, error };
}

function validationError(message: string): NormalizedAuthError {
  return {
    code: 'VALIDATION_ERROR',
    message,
  };
}

function normalizeEmailInput(email: string): string {
  return email.trim().toLowerCase();
}

export function createAuthService(
  getClient: () => SupabaseClient = getSupabaseClient
): AuthService {
  return {
    async signUp(
      email: string,
      password: string,
      emailRedirectTo?: string
    ): Promise<AuthResult<AuthSessionPayload>> {
      const cleanEmail = normalizeEmailInput(email);
      if (!cleanEmail || !password) {
        return fail(validationError('Email and password are required.'));
      }

      try {
        const { data, error } = await getClient().auth.signUp({
          email: cleanEmail,
          password,
          options: emailRedirectTo ? { emailRedirectTo } : undefined,
        });

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok({ user: data.user, session: data.session });
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async signIn(
      email: string,
      password: string
    ): Promise<AuthResult<AuthSessionPayload>> {
      const cleanEmail = normalizeEmailInput(email);
      if (!cleanEmail || !password) {
        return fail(validationError('Email and password are required.'));
      }

      try {
        const { data, error } = await getClient().auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok({ user: data.user, session: data.session });
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async signOut(
      scope: 'local' | 'global' | 'others' = 'local'
    ): Promise<AuthResult<void>> {
      try {
        const client = getClient();
        const { error } = await client.auth.signOut({ scope });

        if (error) {
          if (scope === 'global') {
            // Fall back to local revocation so offline users can still sign out cleanly.
            const localResult = await client.auth.signOut({ scope: 'local' });
            if (!localResult.error) {
              return ok(undefined);
            }
          }
          return fail(normalizeAuthError(error));
        }

        return ok(undefined);
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async getSession(): Promise<AuthResult<Session | null>> {
      try {
        const { data, error } = await getClient().auth.getSession();

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok(data.session);
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async resetPasswordForEmail(
      email: string,
      redirectTo: string
    ): Promise<AuthResult<void>> {
      const cleanEmail = normalizeEmailInput(email);
      if (!cleanEmail) {
        return fail(validationError('Email address is required.'));
      }

      try {
        const { error } = await getClient().auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok(undefined);
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async updatePassword(newPassword: string): Promise<AuthResult<User | null>> {
      if (!newPassword) {
        return fail(validationError('A new password is required.'));
      }

      try {
        const { data, error } = await getClient().auth.updateUser({
          password: newPassword,
        });

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok(data.user);
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async resendVerificationEmail(
      email: string,
      redirectTo: string
    ): Promise<AuthResult<void>> {
      const cleanEmail = normalizeEmailInput(email);
      if (!cleanEmail) {
        return fail(validationError('Email address is required.'));
      }

      try {
        const { error } = await getClient().auth.resend({
          type: 'signup',
          email: cleanEmail,
          options: {
            emailRedirectTo: redirectTo,
          },
        });

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok(undefined);
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    async exchangeCodeForSession(
      code: string
    ): Promise<AuthResult<AuthSessionPayload>> {
      const trimmedCode = code.trim();
      if (!trimmedCode) {
        return fail({
          code: 'EXPIRED_OR_USED_LINK',
          message: 'Authorization code is missing or invalid.',
        });
      }

      try {
        const { data, error } =
          await getClient().auth.exchangeCodeForSession(trimmedCode);

        if (error) {
          return fail(normalizeAuthError(error));
        }

        return ok({ user: data.user, session: data.session });
      } catch (err) {
        return fail(normalizeAuthError(err));
      }
    },

    subscribeToAuthChanges(callback: AuthChangeCallback): () => void {
      const {
        data: { subscription },
      } = getClient().auth.onAuthStateChange(callback);

      return () => {
        subscription.unsubscribe();
      };
    },
  };
}

export const authService: AuthService = createAuthService();
