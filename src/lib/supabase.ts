import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, type AppStateStatus, type NativeEventSubscription, Platform } from 'react-native';

import { getSupabaseEnv } from './env';
import { secureSessionStorage } from './storage';

let supabaseInstance: SupabaseClient | null = null;
let appStateSubscription: NativeEventSubscription | null = null;

function assertSupportedPlatform(): void {
  if (Platform.OS === 'web') {
    throw new Error(
      'Supabase encrypted session storage is unsupported on web; refusing plaintext session fallback.'
    );
  }
}

function createSupabaseSingleton(): SupabaseClient {
  assertSupportedPlatform();
  const { url, anonKey } = getSupabaseEnv();

  return createClient(url, anonKey, {
    auth: {
      storage: secureSessionStorage,
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Returns the single shared Supabase client instance for native platforms.
 * Lazily initialized so importing the module does not connect or validate before use.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabaseInstance) {
    supabaseInstance = createSupabaseSingleton();
  }
  return supabaseInstance;
}

/**
 * Registers an idempotent AppState listener that keeps Supabase Auth token
 * auto-refresh active while the app is in the foreground and pauses it otherwise.
 * Returns a cleanup callback to remove the listener.
 */
export function registerSupabaseAppStateRefresh(): () => void {
  assertSupportedPlatform();
  const client = getSupabaseClient();

  if (!appStateSubscription) {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void client.auth.startAutoRefresh();
      } else {
        void client.auth.stopAutoRefresh();
      }
    };

    appStateSubscription = AppState.addEventListener('change', handleAppStateChange);

    if (AppState.currentState === 'active') {
      void client.auth.startAutoRefresh();
    }
  }

  return () => {
    appStateSubscription?.remove();
    appStateSubscription = null;
  };
}
