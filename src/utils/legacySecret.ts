import type { LegacySecret } from '@shared/types';
import { sanitizeText } from '@shared/validation';

const MAX_LEGACY_PARAM_LENGTH = 1024;
const MAX_LEGACY_NAME_LENGTH = 100;

/**
 * Strictly validates and decodes legacy v1/v2 Base64 links (#/?secret=...).
 * Read-only compatibility helper: never generates new legacy links and rejects
 * malformed JSON, non-string fields, or oversized payloads without throwing.
 */
export function decodeLegacySecret(rawSecret: string): LegacySecret | null {
  if (
    typeof rawSecret !== 'string' ||
    rawSecret.length === 0 ||
    rawSecret.length > MAX_LEGACY_PARAM_LENGTH
  ) {
    return null;
  }

  try {
    const binary = atob(rawSecret);
    const percentEncoded = binary
      .split('')
      .map((char) => '%' + ('00' + char.charCodeAt(0).toString(16)).slice(-2))
      .join('');
    const jsonText = decodeURIComponent(percentEncoded);
    const parsed: unknown = JSON.parse(jsonText);

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const candidate = parsed as Record<string, unknown>;
    const hasOwn = Object.prototype.hasOwnProperty;
    if (
      !hasOwn.call(candidate, 'giver') ||
      !hasOwn.call(candidate, 'receiver') ||
      typeof candidate.giver !== 'string' ||
      typeof candidate.receiver !== 'string'
    ) {
      return null;
    }

    const giver = sanitizeText(candidate.giver);
    const receiver = sanitizeText(candidate.receiver);

    if (
      !giver ||
      !receiver ||
      giver.length > MAX_LEGACY_NAME_LENGTH ||
      receiver.length > MAX_LEGACY_NAME_LENGTH ||
      giver.toLocaleLowerCase('pt-BR') === receiver.toLocaleLowerCase('pt-BR')
    ) {
      return null;
    }

    return { giver, receiver };
  } catch {
    return null;
  }
}
