const encoder = new TextEncoder();
const decoder = new TextDecoder();

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;
const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates an opaque 192-bit (24-byte) CSPRNG token encoded in Base64URL (32 chars).
 */
export function generateOpaqueToken(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export function isValidTokenFormat(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_PATTERN.test(value);
}

export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === 'string' && IDEMPOTENCY_PATTERN.test(value);
}

export async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return bytesToBase64Url(new Uint8Array(digest));
}

/**
 * Derives an isolated, non-extractable AES-256-GCM CryptoKey using HKDF-SHA-256.
 */
export async function deriveAesGcmKey(
  appSecret: string,
  salt: string,
  info: string
): Promise<CryptoKey> {
  if (!appSecret || appSecret.length < 32) {
    throw new Error('INVALID_APP_SECRET');
  }

  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(appSecret),
    'HKDF',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode(salt),
      info: encoder.encode(info),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts UTF-8 text with AES-256-GCM using a fresh 96-bit CSPRNG nonce
 * and authenticated associated data (AAD) bound to context/field.
 */
export async function encryptField(
  key: CryptoKey,
  plaintext: string,
  aad: string
): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const cipherBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(aad),
    },
    key,
    encoder.encode(plaintext)
  );

  return `v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(cipherBuffer))}`;
}

export async function decryptField(
  key: CryptoKey,
  encoded: string,
  aad: string
): Promise<string> {
  const parts = encoded.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('INVALID_CIPHERTEXT_FORMAT');
  }

  const iv = base64UrlToBytes(parts[1]!);
  const ciphertext = base64UrlToBytes(parts[2]!);
  if (iv.length !== 12 || ciphertext.length < 16) {
    throw new Error('INVALID_CIPHERTEXT_LENGTH');
  }

  const plainBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(aad),
    },
    key,
    ciphertext
  );

  return decoder.decode(plainBuffer);
}
