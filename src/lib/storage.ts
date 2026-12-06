import AsyncStorage from '@react-native-async-storage/async-storage';
import { gcm } from '@noble/ciphers/aes.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const MASTER_KEY_STORE_ID = 'lovelle.auth.master_key.v1';
const ENVELOPE_VERSION = 1 as const;
const MASTER_KEY_BYTES = 32; // 256-bit AES key
const GCM_NONCE_BYTES = 12; // 96-bit GCM nonce
const GCM_TAG_BYTES = 16; // 128-bit GCM authentication tag

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_LOOKUP = (() => {
  const table = new Int16Array(256);
  table.fill(-1);
  for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
    table[BASE64_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

export type SecureStorageErrorCode =
  | 'STORAGE_UNAVAILABLE'
  | 'INVALID_KEY'
  | 'MISSING_MASTER_KEY'
  | 'INVALID_MASTER_KEY'
  | 'INVALID_ENVELOPE'
  | 'DECRYPTION_FAILED'
  | 'STORAGE_IO_ERROR';

/**
 * Non-sensitive error raised when encrypted storage operations fail closed.
 * Never embeds keys, tokens, or plaintext session data.
 */
export class SecureStorageError extends Error {
  readonly code: SecureStorageErrorCode;

  constructor(code: SecureStorageErrorCode, message: string) {
    super(message);
    this.name = 'SecureStorageError';
    this.code = code;
  }
}

export interface EncryptedEnvelopeV1 {
  v: typeof ENVELOPE_VERSION;
  iv: string;
  ct: string;
}

export interface SessionStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

export interface StorageDependencies {
  isSecureStoreAvailable: () => Promise<boolean>;
  getMasterKeyRaw: (keyId: string) => Promise<string | null>;
  setMasterKeyRaw: (keyId: string, value: string) => Promise<void>;
  deleteMasterKeyRaw: (keyId: string) => Promise<void>;
  getPayloadRaw: (key: string) => Promise<string | null>;
  setPayloadRaw: (key: string, value: string) => Promise<void>;
  removePayloadRaw: (key: string) => Promise<void>;
  getRandomBytes: (length: number) => Uint8Array;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    output += BASE64_ALPHABET[(triple >>> 18) & 0x3f];
    output += BASE64_ALPHABET[(triple >>> 12) & 0x3f];
    output += hasB1 ? BASE64_ALPHABET[(triple >>> 6) & 0x3f] : '=';
    output += hasB2 ? BASE64_ALPHABET[triple & 0x3f] : '=';
  }
  return output;
}

export function base64ToBytes(encoded: string): Uint8Array | null {
  if (typeof encoded !== 'string' || encoded.length === 0 || encoded.length % 4 !== 0) {
    return null;
  }

  let padding = 0;
  if (encoded.endsWith('==')) {
    padding = 2;
  } else if (encoded.endsWith('=')) {
    padding = 1;
  }

  const outputLength = (encoded.length / 4) * 3 - padding;
  const output = new Uint8Array(outputLength);
  let outIdx = 0;

  for (let i = 0; i < encoded.length; i += 4) {
    const c0 = encoded.charCodeAt(i);
    const c1 = encoded.charCodeAt(i + 1);
    const c2 = encoded.charCodeAt(i + 2);
    const c3 = encoded.charCodeAt(i + 3);

    const v0 = c0 < 256 ? BASE64_LOOKUP[c0] : -1;
    const v1 = c1 < 256 ? BASE64_LOOKUP[c1] : -1;
    const isPad2 = c2 === 61 && i + 4 === encoded.length;
    const isPad3 = c3 === 61 && i + 4 === encoded.length;
    const v2 = isPad2 ? 0 : c2 < 256 ? BASE64_LOOKUP[c2] : -1;
    const v3 = isPad3 ? 0 : c3 < 256 ? BASE64_LOOKUP[c3] : -1;

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0 || (isPad2 && !isPad3)) {
      return null;
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    output[outIdx++] = (triple >>> 16) & 0xff;
    if (!isPad2 && outIdx < outputLength) {
      output[outIdx++] = (triple >>> 8) & 0xff;
    }
    if (!isPad3 && outIdx < outputLength) {
      output[outIdx++] = triple & 0xff;
    }
  }

  return output;
}

function parseEnvelope(raw: string): { iv: Uint8Array; ct: Uint8Array } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;
  if (
    candidate.v !== ENVELOPE_VERSION ||
    typeof candidate.iv !== 'string' ||
    typeof candidate.ct !== 'string'
  ) {
    return null;
  }

  const iv = base64ToBytes(candidate.iv);
  const ct = base64ToBytes(candidate.ct);
  if (!iv || iv.length !== GCM_NONCE_BYTES || !ct || ct.length < GCM_TAG_BYTES) {
    return null;
  }

  return { iv, ct };
}

const defaultSecureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const defaultDependencies: StorageDependencies = {
  isSecureStoreAvailable: () => SecureStore.isAvailableAsync(),
  getMasterKeyRaw: (keyId) =>
    SecureStore.getItemAsync(keyId, defaultSecureStoreOptions),
  setMasterKeyRaw: (keyId, value) =>
    SecureStore.setItemAsync(keyId, value, defaultSecureStoreOptions),
  deleteMasterKeyRaw: (keyId) =>
    SecureStore.deleteItemAsync(keyId, defaultSecureStoreOptions),
  getPayloadRaw: (key) => AsyncStorage.getItem(key),
  setPayloadRaw: (key, value) => AsyncStorage.setItem(key, value),
  removePayloadRaw: (key) => AsyncStorage.removeItem(key),
  getRandomBytes: (length) => Crypto.getRandomValues(new Uint8Array(length)),
};

function assertValidStorageKey(key: string): void {
  if (typeof key !== 'string' || key.trim().length === 0) {
    throw new SecureStorageError('INVALID_KEY', 'Storage key must be a non-empty string.');
  }
}

export function createEncryptedStorage(
  overrides: Partial<StorageDependencies> = {}
): SessionStorageAdapter {
  const deps: StorageDependencies = { ...defaultDependencies, ...overrides };
  let masterKeyCreationPromise: Promise<Uint8Array> | null = null;

  async function ensureSecureStoreAvailable(): Promise<void> {
    let available = false;
    try {
      available = await deps.isSecureStoreAvailable();
    } catch {
      available = false;
    }

    if (!available) {
      throw new SecureStorageError(
        'STORAGE_UNAVAILABLE',
        'Secure hardware key storage is unavailable on this platform.'
      );
    }
  }

  async function readExistingMasterKey(): Promise<Uint8Array | null> {
    let rawKey: string | null;
    try {
      rawKey = await deps.getMasterKeyRaw(MASTER_KEY_STORE_ID);
    } catch {
      throw new SecureStorageError(
        'STORAGE_IO_ERROR',
        'Unable to read master key from secure storage.'
      );
    }

    if (rawKey === null) {
      return null;
    }

    const decoded = base64ToBytes(rawKey);
    if (!decoded || decoded.length !== MASTER_KEY_BYTES) {
      try {
        await deps.deleteMasterKeyRaw(MASTER_KEY_STORE_ID);
      } catch {
        // Ignore cleanup failure and fail closed below.
      }
      throw new SecureStorageError(
        'INVALID_MASTER_KEY',
        'Stored encryption key failed validation and was cleared.'
      );
    }

    return decoded;
  }

  async function getOrCreateMasterKey(): Promise<Uint8Array> {
    if (masterKeyCreationPromise) {
      return masterKeyCreationPromise;
    }

    masterKeyCreationPromise = (async () => {
      const existing = await readExistingMasterKey();
      if (existing) {
        return existing;
      }

      const freshKey = deps.getRandomBytes(MASTER_KEY_BYTES);
      if (freshKey.length !== MASTER_KEY_BYTES) {
        throw new SecureStorageError(
          'INVALID_MASTER_KEY',
          'Generated encryption key length is invalid.'
        );
      }

      try {
        await deps.setMasterKeyRaw(MASTER_KEY_STORE_ID, bytesToBase64(freshKey));
      } catch {
        throw new SecureStorageError(
          'STORAGE_IO_ERROR',
          'Unable to persist encryption key to secure storage.'
        );
      }

      return freshKey;
    })();

    try {
      return await masterKeyCreationPromise;
    } finally {
      masterKeyCreationPromise = null;
    }
  }

  async function clearPayloadSafely(key: string): Promise<void> {
    try {
      await deps.removePayloadRaw(key);
    } catch {
      // Best-effort cleanup of corrupted entry; caller still receives failure.
    }
  }

  return {
    async getItem(key: string): Promise<string | null> {
      assertValidStorageKey(key);
      await ensureSecureStoreAvailable();

      let rawPayload: string | null;
      try {
        rawPayload = await deps.getPayloadRaw(key);
      } catch {
        throw new SecureStorageError(
          'STORAGE_IO_ERROR',
          'Unable to read encrypted session entry.'
        );
      }

      if (rawPayload === null) {
        return null;
      }

      const envelope = parseEnvelope(rawPayload);
      if (!envelope) {
        await clearPayloadSafely(key);
        throw new SecureStorageError(
          'INVALID_ENVELOPE',
          'Encrypted session envelope was corrupted and has been cleared.'
        );
      }

      let masterKey: Uint8Array | null;
      try {
        masterKey = await readExistingMasterKey();
      } catch (error) {
        await clearPayloadSafely(key);
        throw error;
      }

      if (!masterKey) {
        await clearPayloadSafely(key);
        throw new SecureStorageError(
          'MISSING_MASTER_KEY',
          'Encryption key is missing for an existing session entry; entry cleared.'
        );
      }

      try {
        const cipher = gcm(masterKey, envelope.iv, utf8ToBytes(key));
        const plaintextBytes = cipher.decrypt(envelope.ct);
        return bytesToUtf8(plaintextBytes);
      } catch {
        await clearPayloadSafely(key);
        throw new SecureStorageError(
          'DECRYPTION_FAILED',
          'Session integrity verification failed and the entry was cleared.'
        );
      }
    },

    async setItem(key: string, value: string): Promise<void> {
      assertValidStorageKey(key);
      await ensureSecureStoreAvailable();

      const masterKey = await getOrCreateMasterKey();
      const nonce = deps.getRandomBytes(GCM_NONCE_BYTES);
      if (nonce.length !== GCM_NONCE_BYTES) {
        throw new SecureStorageError(
          'STORAGE_IO_ERROR',
          'Failed to generate a valid encryption nonce.'
        );
      }

      const cipher = gcm(masterKey, nonce, utf8ToBytes(key));
      const ciphertext = cipher.encrypt(utf8ToBytes(value));

      const envelope: EncryptedEnvelopeV1 = {
        v: ENVELOPE_VERSION,
        iv: bytesToBase64(nonce),
        ct: bytesToBase64(ciphertext),
      };

      try {
        await deps.setPayloadRaw(key, JSON.stringify(envelope));
      } catch {
        throw new SecureStorageError(
          'STORAGE_IO_ERROR',
          'Unable to persist encrypted session entry.'
        );
      }
    },

    async removeItem(key: string): Promise<void> {
      assertValidStorageKey(key);
      try {
        await deps.removePayloadRaw(key);
      } catch {
        throw new SecureStorageError(
          'STORAGE_IO_ERROR',
          'Unable to remove encrypted session entry.'
        );
      }
    },
  };
}

export const secureSessionStorage: SessionStorageAdapter = createEncryptedStorage();
