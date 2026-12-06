export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

export type EnvValidationErrorCode =
  | 'MISSING_SUPABASE_URL'
  | 'INVALID_SUPABASE_URL'
  | 'MISSING_SUPABASE_ANON_KEY'
  | 'INVALID_SUPABASE_ANON_KEY';

/**
 * Non-sensitive error thrown when required public Supabase environment variables
 * are missing or malformed. Never includes environment values.
 */
export class EnvValidationError extends Error {
  readonly code: EnvValidationErrorCode;

  constructor(code: EnvValidationErrorCode, message: string) {
    super(message);
    this.name = 'EnvValidationError';
    this.code = code;
  }
}

const MIN_ANON_KEY_LENGTH = 20;

function isPlaceholderUrl(parsed: URL): boolean {
  return (
    parsed.hostname === 'your-project-ref.supabase.co' ||
    parsed.hostname.includes('your-project')
  );
}

function isPlaceholderAnonKey(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized === 'your-supabase-anon-key' ||
    normalized.includes('your-supabase') ||
    normalized.includes('placeholder')
  );
}

function validateSupabaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    throw new EnvValidationError(
      'MISSING_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL is missing or empty.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new EnvValidationError(
      'INVALID_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL must be a valid URL.'
    );
  }

  const isLocalHttp =
    __DEV__ &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '10.0.2.2');

  if ((parsed.protocol !== 'https:' && !isLocalHttp) || !parsed.hostname) {
    throw new EnvValidationError(
      'INVALID_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL must use HTTPS (or local HTTP in development).'
    );
  }

  if (isPlaceholderUrl(parsed)) {
    throw new EnvValidationError(
      'INVALID_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_URL is still set to a placeholder value.'
    );
  }

  return trimmed.replace(/\/+$/, '');
}

function validateSupabaseAnonKey(rawKey: string | undefined): string {
  const trimmed = rawKey?.trim();
  if (!trimmed) {
    throw new EnvValidationError(
      'MISSING_SUPABASE_ANON_KEY',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY is missing or empty.'
    );
  }

  if (
    trimmed.length < MIN_ANON_KEY_LENGTH ||
    /\s/.test(trimmed) ||
    isPlaceholderAnonKey(trimmed)
  ) {
    throw new EnvValidationError(
      'INVALID_SUPABASE_ANON_KEY',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY is malformed or still set to a placeholder value.'
    );
  }

  return trimmed;
}

/**
 * Reads and validates public Supabase configuration from Expo's static env vars.
 */
export function getSupabaseEnv(): SupabaseEnv {
  const url = validateSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
  const anonKey = validateSupabaseAnonKey(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

  return { url, anonKey };
}
