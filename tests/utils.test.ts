import { describe, expect, it } from 'vitest';
import {
  clearOrganizerSession,
  loadManualSentOrders,
  loadOrganizerSession,
  saveManualSentOrders,
  saveOrganizerSession,
} from '../src/utils/storage';
import {
  buildOrganizerRecoveryUrl,
  buildParticipantUrl,
  buildParticipantWhatsAppHref,
} from '../src/utils/whatsapp';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('WhatsApp helpers and manual sent tracking', () => {
  it('builds properly encoded wa.me URL preserving hash fragment token', () => {
    const base = 'https://amigo-secreto-festivo.workers.dev';
    const link = buildParticipantUrl(base, 'abcDEF1234567890_-xyz12345');
    expect(link).toBe('https://amigo-secreto-festivo.workers.dev/#/r/abcDEF1234567890_-xyz12345');

    const href = buildParticipantWhatsAppHref('Érica', link, 'Natal da Família');
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    const decodedText = decodeURIComponent(href.slice('https://wa.me/?text='.length));
    expect(decodedText).toContain('Olá, Érica!');
    expect(decodedText).toContain('Natal da Família');
    expect(decodedText).toContain(link);

    const rec = buildOrganizerRecoveryUrl(base, 'orgToken1234567890123456');
    expect(rec).toBe('https://amigo-secreto-festivo.workers.dev/#/o/orgToken1234567890123456');
  });

  it('persists manual sent markings per draw and expires stale organizer sessions', () => {
    const storage = createMemoryStorage();
    saveManualSentOrders('draw-1', new Set([2, 0]), storage);
    expect(Array.from(loadManualSentOrders('draw-1', storage))).toEqual([0, 2]);

    saveOrganizerSession(
      {
        drawId: 'draw-1',
        organizerToken: 'tok1234567890123456789012',
        eventTitle: 'Natal',
        expiresAt: 1_000,
      },
      storage
    );

    expect(loadOrganizerSession(900, storage)?.drawId).toBe('draw-1');
    // Expired session is purged automatically along with its sent markers
    expect(loadOrganizerSession(1_001, storage)).toBeNull();
    expect(loadManualSentOrders('draw-1', storage).size).toBe(0);

    saveOrganizerSession(
      {
        drawId: 'draw-2',
        organizerToken: 'tok2234567890123456789012',
        eventTitle: null,
        expiresAt: 5_000,
      },
      storage
    );
    clearOrganizerSession('draw-2', storage);
    expect(loadOrganizerSession(1_000, storage)).toBeNull();
  });
});
