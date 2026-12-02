import { describe, expect, it } from 'vitest';
import { decodeLegacySecret } from '../src/utils/legacySecret';

function encodeLegacy(obj: unknown): string {
  const json = JSON.stringify(obj);
  return btoa(
    encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p1: string) =>
      String.fromCharCode(parseInt(p1, 16))
    )
  );
}

describe('legacy v1/v2 link decoder compatibility & hardening', () => {
  it('decodes valid UTF-8 legacy Base64 payloads', () => {
    const encoded = encodeLegacy({ giver: 'José Álvares', receiver: 'Mônica 🎄' });
    expect(decodeLegacySecret(encoded)).toEqual({
      giver: 'José Álvares',
      receiver: 'Mônica 🎄',
    });
  });

  it('rejects malformed object payloads that previously crashed React (P04)', () => {
    const crashPayload = encodeLegacy({ giver: { nested: 1 }, receiver: 'Bob' });
    expect(decodeLegacySecret(crashPayload)).toBeNull();
  });

  it('rejects invalid Base64, arrays, empty strings, self-draws, and oversized payloads', () => {
    expect(decodeLegacySecret('')).toBeNull();
    expect(decodeLegacySecret('not-valid-base64!!!')).toBeNull();
    expect(decodeLegacySecret(encodeLegacy(['Ana', 'Bia']))).toBeNull();
    expect(decodeLegacySecret(encodeLegacy({ giver: '   ', receiver: 'Bob' }))).toBeNull();
    expect(decodeLegacySecret(encodeLegacy({ giver: 'Ana', receiver: 'ana' }))).toBeNull();
    expect(decodeLegacySecret('A'.repeat(2000))).toBeNull();
  });
});
