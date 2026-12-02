import type { LocalDrawBackup, StaticParticipantLink } from '@shared/types';
import {
  MAX_BACKUP_FILE_BYTES,
  MAX_EVENT_TITLE_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  sanitizeText,
} from '@shared/validation';
import { decodeStaticRevealPayload } from './staticLink';

const LOCAL_DRAW_KEY = 'asf_v3_static_local_draw';

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function validateBackupObject(parsed: unknown): LocalDrawBackup | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;

  if (
    obj.version !== 3 ||
    typeof obj.drawId !== 'string' ||
    obj.drawId.length < 6 ||
    obj.drawId.length > 64 ||
    typeof obj.createdAt !== 'number' ||
    !Number.isFinite(obj.createdAt) ||
    !Array.isArray(obj.participants) ||
    obj.participants.length < MIN_PARTICIPANTS ||
    obj.participants.length > MAX_PARTICIPANTS
  ) {
    return null;
  }

  let eventTitle: string | null = null;
  if (obj.eventTitle !== null && obj.eventTitle !== undefined) {
    if (typeof obj.eventTitle !== 'string') return null;
    const cleanedTitle = sanitizeText(obj.eventTitle);
    if (cleanedTitle.length > MAX_EVENT_TITLE_LENGTH) return null;
    eventTitle = cleanedTitle || null;
  }

  const participants: StaticParticipantLink[] = [];
  const seenOrders = new Set<number>();

  for (const item of obj.participants) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const p = item as Record<string, unknown>;
    if (
      typeof p.displayOrder !== 'number' ||
      !Number.isInteger(p.displayOrder) ||
      p.displayOrder < 0 ||
      seenOrders.has(p.displayOrder) ||
      typeof p.name !== 'string' ||
      typeof p.payload !== 'string'
    ) {
      return null;
    }

    const cleanedName = sanitizeText(p.name);
    if (!cleanedName || cleanedName.length > MAX_NAME_LENGTH) return null;
    const decodedPayload = decodeStaticRevealPayload(p.payload);
    if (!decodedPayload || decodedPayload.giver !== cleanedName) return null;

    seenOrders.add(p.displayOrder);
    participants.push({
      displayOrder: p.displayOrder,
      name: cleanedName,
      payload: p.payload,
    });
  }

  participants.sort((a, b) => a.displayOrder - b.displayOrder);

  const sentOrders: number[] = [];
  if (Array.isArray(obj.sentOrders)) {
    const uniqueSent = new Set<number>();
    for (const n of obj.sentOrders) {
      if (typeof n === 'number' && Number.isInteger(n) && seenOrders.has(n) && !uniqueSent.has(n)) {
        uniqueSent.add(n);
        sentOrders.push(n);
      }
    }
    sentOrders.sort((a, b) => a - b);
  }

  return {
    version: 3,
    drawId: obj.drawId,
    eventTitle,
    createdAt: obj.createdAt,
    participants,
    sentOrders,
  };
}

export function saveLocalDraw(draw: LocalDrawBackup, storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(LOCAL_DRAW_KEY, JSON.stringify(draw));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function loadLocalDraw(storage?: Storage): LocalDrawBackup | null {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(LOCAL_DRAW_KEY);
    if (!raw) return null;
    const validated = validateBackupObject(JSON.parse(raw));
    if (!validated) {
      store.removeItem(LOCAL_DRAW_KEY);
      return null;
    }
    return validated;
  } catch {
    store.removeItem(LOCAL_DRAW_KEY);
    return null;
  }
}

export function clearLocalDraw(storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(LOCAL_DRAW_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Updates exclusively manual "Enviado" markings in localStorage.
 * Opening WhatsApp or copying a link MUST NOT invoke this function.
 */
export function saveManualSentOrdersForLocalDraw(
  drawId: string,
  sentOrders: ReadonlySet<number>,
  storage?: Storage
): void {
  const current = loadLocalDraw(storage);
  if (!current || current.drawId !== drawId) return;
  saveLocalDraw(
    {
      ...current,
      sentOrders: Array.from(sentOrders).sort((a, b) => a - b),
    },
    storage
  );
}

export function serializeLocalBackupJson(draw: LocalDrawBackup): string {
  return JSON.stringify(draw, null, 2);
}

export function parseLocalBackupJson(rawText: string): LocalDrawBackup | null {
  if (typeof rawText !== 'string' || rawText.length === 0 || rawText.length > MAX_BACKUP_FILE_BYTES) {
    return null;
  }
  try {
    return validateBackupObject(JSON.parse(rawText));
  } catch {
    return null;
  }
}
