import { describe, expect, it } from 'vitest';
import {
  decryptField,
  deriveAesGcmKey,
  encryptField,
  generateOpaqueToken,
  isValidTokenFormat,
  sha256Base64Url,
} from '../worker/crypto';

const TEST_SECRET = 'unit-test-secret-with-more-than-thirty-two-bytes-0123456789';

describe('worker/crypto protections', () => {
  it('generates high-entropy URL-safe opaque tokens', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const token = generateOpaqueToken(24);
      expect(token).toHaveLength(32);
      expect(isValidTokenFormat(token)).toBe(true);
      expect(seen.has(token)).toBe(false);
      seen.add(token);
    }
  });

  it('uses a unique 96-bit nonce for every AES-256-GCM encryption', async () => {
    const key = await deriveAesGcmKey(TEST_SECRET, 'draw-1', 'draw-fields-v1');
    const nonces = new Set<string>();
    const ciphertexts = new Set<string>();

    for (let i = 0; i < 100; i++) {
      const enc = await encryptField(key, 'Maria Clara 🎄', 'draw:1:p:0:giver');
      const [ver, iv] = enc.split('.');
      expect(ver).toBe('v1');
      expect(iv).toBeTruthy();
      expect(nonces.has(iv!)).toBe(false);
      nonces.add(iv!);
      ciphertexts.add(enc);

      const dec = await decryptField(key, enc, 'draw:1:p:0:giver');
      expect(dec).toBe('Maria Clara 🎄');
    }

    expect(nonces.size).toBe(100);
    expect(ciphertexts.size).toBe(100);
  });

  it('rejects tampered ciphertext, wrong AAD, or wrong HKDF key', async () => {
    const key1 = await deriveAesGcmKey(TEST_SECRET, 'draw-1', 'draw-fields-v1');
    const key2 = await deriveAesGcmKey(TEST_SECRET, 'draw-2', 'draw-fields-v1');
    const enc = await encryptField(key1, 'Segredo', 'draw:1:p:0:receiver');

    // Wrong AAD must fail
    await expect(decryptField(key1, enc, 'draw:1:p:1:receiver')).rejects.toThrow();

    // Wrong key must fail
    await expect(decryptField(key2, enc, 'draw:1:p:0:receiver')).rejects.toThrow();

    // Tampered ciphertext character must fail
    const parts = enc.split('.');
    const ct = parts[2]!;
    const flippedChar = ct[0] === 'A' ? 'B' : 'A';
    const tampered = `${parts[0]}.${parts[1]}.${flippedChar}${ct.slice(1)}`;
    await expect(decryptField(key1, tampered, 'draw:1:p:0:receiver')).rejects.toThrow();
  });

  it('computes deterministic SHA-256 Base64URL hashes', async () => {
    const h1 = await sha256Base64Url('token-exemplo');
    const h2 = await sha256Base64Url('token-exemplo');
    const h3 = await sha256Base64Url('token-diferente');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
