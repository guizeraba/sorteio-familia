import type { AllowedTtlDays } from './types';

export const MIN_PARTICIPANTS = 2;
export const MAX_PARTICIPANTS = 100;
export const MAX_NAME_LENGTH = 60;
export const MAX_EVENT_TITLE_LENGTH = 60;
export const MAX_REQUEST_BODY_BYTES = 16 * 1024;
export const ALLOWED_TTL_DAYS: readonly AllowedTtlDays[] = [15, 30, 60] as const;
export const DEFAULT_TTL_DAYS: AllowedTtlDays = 30;

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F-\u009F]/g;
const MULTI_SPACE_REGEX = /\s+/g;

export function sanitizeText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(CONTROL_CHARS_REGEX, ' ')
    .replace(MULTI_SPACE_REGEX, ' ')
    .trim();
}

export function parseNamesTextarea(input: string): string[] {
  return input.split(/\r?\n/);
}

export interface NormalizedNamesResult {
  names: string[];
  removedDuplicatesCount: number;
  tooLongCount: number;
}

export function normalizeParticipantNames(rawNames: readonly string[]): NormalizedNamesResult {
  const seen = new Set<string>();
  const names: string[] = [];
  let removedDuplicatesCount = 0;
  let tooLongCount = 0;

  for (const raw of rawNames) {
    if (typeof raw !== 'string') continue;
    const cleaned = sanitizeText(raw);
    if (!cleaned) continue;

    if (cleaned.length > MAX_NAME_LENGTH) {
      tooLongCount += 1;
      continue;
    }

    const key = cleaned.toLocaleLowerCase('pt-BR');
    if (seen.has(key)) {
      removedDuplicatesCount += 1;
      continue;
    }

    seen.add(key);
    names.push(cleaned);
  }

  return { names, removedDuplicatesCount, tooLongCount };
}

export type ValidatedDrawInput =
  | {
      ok: true;
      names: string[];
      removedDuplicatesCount: number;
      eventTitle: string | null;
      ttlDays: AllowedTtlDays;
    }
  | {
      ok: false;
      code: string;
      error: string;
    };

export function validateDrawInput(
  rawNames: unknown,
  rawEventTitle?: unknown,
  rawTtlDays?: unknown
): ValidatedDrawInput {
  if (!Array.isArray(rawNames)) {
    return {
      ok: false,
      code: 'INVALID_NAMES',
      error: 'Informe uma lista válida de participantes.',
    };
  }

  if (rawNames.length > MAX_PARTICIPANTS * 3) {
    return {
      ok: false,
      code: 'TOO_MANY_LINES',
      error: `O limite máximo é de ${MAX_PARTICIPANTS} participantes por sorteio.`,
    };
  }

  const { names, removedDuplicatesCount, tooLongCount } = normalizeParticipantNames(
    rawNames.filter((item): item is string => typeof item === 'string')
  );

  if (tooLongCount > 0) {
    return {
      ok: false,
      code: 'NAME_TOO_LONG',
      error: `Cada nome deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`,
    };
  }

  if (names.length < MIN_PARTICIPANTS) {
    return {
      ok: false,
      code: 'TOO_FEW_PARTICIPANTS',
      error: `Você precisa de pelo menos ${MIN_PARTICIPANTS} participantes distintos para realizar o sorteio.`,
    };
  }

  if (names.length > MAX_PARTICIPANTS) {
    return {
      ok: false,
      code: 'TOO_MANY_PARTICIPANTS',
      error: `O limite máximo é de ${MAX_PARTICIPANTS} participantes por sorteio.`,
    };
  }

  let eventTitle: string | null = null;
  if (rawEventTitle !== undefined && rawEventTitle !== null && rawEventTitle !== '') {
    if (typeof rawEventTitle !== 'string') {
      return {
        ok: false,
        code: 'INVALID_EVENT_TITLE',
        error: 'O nome do evento informado é inválido.',
      };
    }
    const cleanedTitle = sanitizeText(rawEventTitle);
    if (cleanedTitle.length > MAX_EVENT_TITLE_LENGTH) {
      return {
        ok: false,
        code: 'EVENT_TITLE_TOO_LONG',
        error: `O nome do evento deve ter no máximo ${MAX_EVENT_TITLE_LENGTH} caracteres.`,
      };
    }
    eventTitle = cleanedTitle || null;
  }

  let ttlDays: AllowedTtlDays = DEFAULT_TTL_DAYS;
  if (rawTtlDays !== undefined && rawTtlDays !== null) {
    if (
      typeof rawTtlDays !== 'number' ||
      !ALLOWED_TTL_DAYS.includes(rawTtlDays as AllowedTtlDays)
    ) {
      return {
        ok: false,
        code: 'INVALID_TTL',
        error: 'Prazo de expiração inválido. Escolha entre 15, 30 ou 60 dias.',
      };
    }
    ttlDays = rawTtlDays as AllowedTtlDays;
  }

  return {
    ok: true,
    names,
    removedDuplicatesCount,
    eventTitle,
    ttlDays,
  };
}
