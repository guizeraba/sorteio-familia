import type { StaticRevealData } from '@shared/types';
import { MAX_EVENT_TITLE_LENGTH, MAX_NAME_LENGTH, sanitizeText } from '@shared/validation';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const MAX_STATIC_PAYLOAD_LENGTH = 1024;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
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
 * Codifica o convite individual v3 estático em Base64URL para uso no fragmento `#/r/...`.
 * Importante: por ser 100% sem servidor, os dados ficam no fragmento `#` (não são enviados
 * ao servidor HTTP), mas não substituem sigilo criptográfico de servidor contra inspeção técnica.
 */
export function encodeStaticRevealPayload(data: StaticRevealData): string {
  const compact: { v: 3; g: string; r: string; e?: string } = {
    v: 3,
    g: data.giver,
    r: data.receiver,
  };
  if (data.eventTitle) {
    compact.e = data.eventTitle;
  }
  const bytes = encoder.encode(JSON.stringify(compact));
  return bytesToBase64Url(bytes);
}

/**
 * Decodifica e valida estritamente um payload estático `#/r/<payload>` sem lançar exceções.
 */
export function decodeStaticRevealPayload(rawPayload: string): StaticRevealData | null {
  if (
    typeof rawPayload !== 'string' ||
    rawPayload.length === 0 ||
    rawPayload.length > MAX_STATIC_PAYLOAD_LENGTH ||
    !/^[A-Za-z0-9_-]+$/.test(rawPayload)
  ) {
    return null;
  }

  try {
    const json = decoder.decode(base64UrlToBytes(rawPayload));
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const obj = parsed as Record<string, unknown>;
    const hasOwn = Object.prototype.hasOwnProperty;
    if (
      !hasOwn.call(obj, 'v') ||
      !hasOwn.call(obj, 'g') ||
      !hasOwn.call(obj, 'r') ||
      obj.v !== 3 ||
      typeof obj.g !== 'string' ||
      typeof obj.r !== 'string'
    ) {
      return null;
    }

    const giver = sanitizeText(obj.g);
    const receiver = sanitizeText(obj.r);
    if (
      !giver ||
      !receiver ||
      giver.length > MAX_NAME_LENGTH ||
      receiver.length > MAX_NAME_LENGTH ||
      giver.toLocaleLowerCase('pt-BR') === receiver.toLocaleLowerCase('pt-BR')
    ) {
      return null;
    }

    let eventTitle: string | null = null;
    if (hasOwn.call(obj, 'e') && obj.e !== undefined && obj.e !== null) {
      if (typeof obj.e !== 'string') return null;
      const cleanedTitle = sanitizeText(obj.e);
      if (cleanedTitle.length > MAX_EVENT_TITLE_LENGTH) return null;
      eventTitle = cleanedTitle || null;
    }

    return { giver, receiver, eventTitle };
  } catch {
    return null;
  }
}

export function generateLocalDrawId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}
