export const MIN_PARTICIPANTS = 2;
export const MAX_PARTICIPANTS = 100;
export const MAX_NAME_LENGTH = 60;
export const MAX_EVENT_TITLE_LENGTH = 60;
export const MAX_TEXTAREA_CHARS = 10_000;
export const MAX_BACKUP_FILE_BYTES = 256 * 1024;

// Remove C0/C1 control chars, Unicode BiDi override/isolate controls, and zero-width spoofing chars
const CONTROL_AND_BIDI_REGEX =
  /[\u0000-\u001F\u007F-\u009F\u061C\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const MULTI_SPACE_REGEX = /\s+/g;

export function sanitizeText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(CONTROL_AND_BIDI_REGEX, ' ')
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
    }
  | {
      ok: false;
      code: string;
      error: string;
    };

export function validateDrawInput(rawNames: unknown, rawEventTitle?: unknown): ValidatedDrawInput {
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

  return {
    ok: true,
    names,
    removedDuplicatesCount,
    eventTitle,
  };
}
