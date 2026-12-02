const ORGANIZER_SESSION_KEY = 'asf_v3_organizer_session';
const SENT_PREFIX = 'asf_v3_sent_';

export interface SavedOrganizerSession {
  drawId: string;
  organizerToken: string;
  eventTitle: string | null;
  expiresAt: number;
}

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function saveOrganizerSession(session: SavedOrganizerSession, storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(ORGANIZER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore quota/privacy-mode errors
  }
}

export function loadOrganizerSession(
  nowSec = Math.floor(Date.now() / 1000),
  storage?: Storage
): SavedOrganizerSession | null {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(ORGANIZER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedOrganizerSession>;
    if (
      typeof parsed.drawId !== 'string' ||
      typeof parsed.organizerToken !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      store.removeItem(ORGANIZER_SESSION_KEY);
      return null;
    }
    if (parsed.expiresAt <= nowSec) {
      store.removeItem(ORGANIZER_SESSION_KEY);
      store.removeItem(`${SENT_PREFIX}${parsed.drawId}`);
      return null;
    }
    return {
      drawId: parsed.drawId,
      organizerToken: parsed.organizerToken,
      eventTitle: typeof parsed.eventTitle === 'string' ? parsed.eventTitle : null,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function clearOrganizerSession(drawId?: string, storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(ORGANIZER_SESSION_KEY);
    if (drawId) {
      store.removeItem(`${SENT_PREFIX}${drawId}`);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Loads the set of displayOrder indices manually marked as "sent" by the organizer.
 * IMPORTANT: Marking is strictly manual — opening WhatsApp or copying a link must NOT call this.
 */
export function loadManualSentOrders(drawId: string, storage?: Storage): Set<number> {
  const store = getStorage(storage);
  if (!store) return new Set();
  try {
    const raw = store.getItem(`${SENT_PREFIX}${drawId}`);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is number => Number.isInteger(item) && item >= 0));
  } catch {
    return new Set();
  }
}

export function saveManualSentOrders(
  drawId: string,
  sentOrders: ReadonlySet<number>,
  storage?: Storage
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(`${SENT_PREFIX}${drawId}`, JSON.stringify(Array.from(sentOrders).sort((a, b) => a - b)));
  } catch {
    // Ignore storage errors
  }
}
