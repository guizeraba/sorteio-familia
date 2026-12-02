import { describe, expect, it } from 'vitest';
import {
  AFFILIATE_ADVERTISING_NOTICE,
  AFFILIATE_PRICE_DISCLAIMER,
  areAffiliateOffersVisible,
  GIFT_CATEGORIES,
  isValidAffiliateUrl,
  PUBLIC_AFFILIATE_OFFERS_ENABLED,
} from '../src/config/affiliates';
import {
  canDisplayProductPhoto,
  CATALOG_FILTERS,
  CATALOG_PRODUCTS,
  getValidCatalogProducts,
  isValidLocalProductImage,
} from '../src/config/catalog';
import { decodeStaticRevealPayload, encodeStaticRevealPayload } from '../src/utils/staticLink';
import {
  clearLocalDraw,
  loadLocalDraw,
  parseLocalBackupJson,
  saveLocalDraw,
  saveManualSentOrdersForLocalDraw,
  serializeLocalBackupJson,
} from '../src/utils/storage';
import { buildParticipantUrl, buildParticipantWhatsAppHref } from '../src/utils/whatsapp';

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

describe('static reveal link encoding & validation', () => {
  it('encodes and decodes UTF-8 names and optional event titles safely', () => {
    const payload = encodeStaticRevealPayload({
      giver: 'Érica',
      receiver: 'João Pedro 🎄',
      eventTitle: 'Ceia da Família',
    });
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeStaticRevealPayload(payload)).toEqual({
      giver: 'Érica',
      receiver: 'João Pedro 🎄',
      eventTitle: 'Ceia da Família',
    });
  });

  it('rejects malformed, wrong-version, non-string, or oversized payloads', () => {
    expect(decodeStaticRevealPayload('')).toBeNull();
    expect(decodeStaticRevealPayload('invalid!!!')).toBeNull();
    expect(decodeStaticRevealPayload('A'.repeat(2000))).toBeNull();

    const wrongObj = btoa(JSON.stringify({ v: 3, g: { nested: true }, r: 'Bob' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    expect(decodeStaticRevealPayload(wrongObj)).toBeNull();

    // Rejects tampered self-draw and strips Unicode BiDi spoofing characters
    const selfDraw = encodeStaticRevealPayload({ giver: 'Ana', receiver: 'ana', eventTitle: null });
    expect(decodeStaticRevealPayload(selfDraw)).toBeNull();

    const bidiPayload = encodeStaticRevealPayload({
      giver: 'Ana\u202E',
      receiver: 'João\u200B',
      eventTitle: null,
    });
    expect(decodeStaticRevealPayload(bidiPayload)).toEqual({
      giver: 'Ana',
      receiver: 'João',
      eventTitle: null,
    });
  });
});

describe('WhatsApp links, local backup/recovery, and manual sent tracking', () => {
  it('builds encoded wa.me links with hash fragment payload', () => {
    const payload = encodeStaticRevealPayload({
      giver: 'Tia Ana',
      receiver: 'Pedrinho',
      eventTitle: 'Natal',
    });
    const url = buildParticipantUrl('https://amigosecretofestivo.pages.dev', payload);
    expect(url).toBe(`https://amigosecretofestivo.pages.dev/#/r/${payload}`);

    const href = buildParticipantWhatsAppHref('Tia Ana', url, 'Natal');
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(href.slice('https://wa.me/?text='.length));
    expect(decoded).toContain('Olá, Tia Ana!');
    expect(decoded).toContain(url);
    expect(decoded.toLowerCase()).not.toContain('meli.la');
    expect(decoded.toLowerCase()).not.toContain('mercadolivre');
    expect(decoded.toLowerCase()).not.toContain('presentes');
  });

  it('saves, exports, validates, restores, and clears local draw backups with manual sent state', () => {
    const storage = createMemoryStorage();
    const p0 = encodeStaticRevealPayload({ giver: 'Maria', receiver: 'João', eventTitle: 'Ceia' });
    const p1 = encodeStaticRevealPayload({ giver: 'João', receiver: 'Maria', eventTitle: 'Ceia' });

    const draw = {
      version: 3 as const,
      drawId: 'draw-local-001',
      eventTitle: 'Ceia',
      createdAt: 1_765_000_000,
      participants: [
        { displayOrder: 0, name: 'Maria', payload: p0 },
        { displayOrder: 1, name: 'João', payload: p1 },
      ],
      sentOrders: [],
    };

    saveLocalDraw(draw, storage);
    saveManualSentOrdersForLocalDraw('draw-local-001', new Set([0]), storage);

    const loaded = loadLocalDraw(storage);
    expect(loaded?.sentOrders).toEqual([0]);

    const jsonText = serializeLocalBackupJson(loaded!);
    const restored = parseLocalBackupJson(jsonText);
    expect(restored).toEqual(loaded);

    expect(parseLocalBackupJson('{"version":3,"participants":[]}')).toBeNull();
    expect(parseLocalBackupJson('not json')).toBeNull();

    // Rejects tampered backup where participant label does not match payload giver
    const tamperedBackup = JSON.stringify({
      ...loaded!,
      participants: [
        { displayOrder: 0, name: 'Outro Nome', payload: p0 },
        { displayOrder: 1, name: 'João', payload: p1 },
      ],
    });
    expect(parseLocalBackupJson(tamperedBackup)).toBeNull();

    clearLocalDraw(storage);
    expect(loadLocalDraw(storage)).toBeNull();
  });
});

describe('public gift suggestions & affiliate safety configuration', () => {
  it('enables public affiliate offers for the 4 official links with valid safety guards', () => {
    expect(PUBLIC_AFFILIATE_OFFERS_ENABLED).toBe(true);
    expect(areAffiliateOffersVisible('127.0.0.1')).toBe(true);
    expect(areAffiliateOffersVisible('localhost')).toBe(true);
    expect(areAffiliateOffersVisible('amigosecretofestivo.pages.dev')).toBe(true);
    expect(areAffiliateOffersVisible('')).toBe(true);

    expect(AFFILIATE_ADVERTISING_NOTICE).toBe(
      'Publicidade: podemos receber uma comissão pelas compras realizadas por esses links.'
    );
    expect(AFFILIATE_PRICE_DISCLAIMER).toContain('Preços e disponibilidade podem variar');

    expect(GIFT_CATEGORIES.map((c) => c.id)).toEqual(['ate-30', 'ate-50', 'ate-100', 'criativos']);
    expect(GIFT_CATEGORIES.map((c) => c.url)).toEqual([
      'https://meli.la/1rPNCfh',
      'https://meli.la/2hznpLA',
      'https://meli.la/1vGL2jj',
      'https://meli.la/1eSDfjq',
    ]);

    for (const cat of GIFT_CATEGORIES) {
      expect(isValidAffiliateUrl(cat.url)).toBe(true);
    }

    expect(isValidAffiliateUrl('https://example.com/oferta')).toBe(true);
    expect(isValidAffiliateUrl('http://example.com/oferta')).toBe(false);
    expect(isValidAffiliateUrl('https://user:pass@example.com/oferta')).toBe(false);
    expect(isValidAffiliateUrl('https://localhost/oferta')).toBe(false);
    expect(isValidAffiliateUrl('https://127.0.0.1/oferta')).toBe(false);
    expect(isValidAffiliateUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates centralized individual product catalog separately from collections', () => {
    expect(CATALOG_FILTERS.map((f) => f.label)).toEqual([
      'Todos',
      'Até R$ 30',
      'Até R$ 50',
      'Até R$ 100',
      'Criativos',
    ]);

    const allProducts = getValidCatalogProducts('all');
    expect(allProducts).toHaveLength(12);
    expect(getValidCatalogProducts('ate-30')).toHaveLength(3);
    expect(getValidCatalogProducts('ate-50')).toHaveLength(3);
    expect(getValidCatalogProducts('ate-100')).toHaveLength(3);
    expect(getValidCatalogProducts('criativos')).toHaveLength(3);

    const mug = CATALOG_PRODUCTS.find((p) => p.id === 'caneca');
    expect(mug).toBeDefined();
    expect(mug?.name).toBe('Caneca personalizada de porcelana');
    expect(mug?.category).toBe('ate-30');
    expect(mug?.affiliateUrl).toBe('https://meli.la/1DGnaJW');

    // Individual product URLs must be unique and not collide with the 4 collection URLs
    const collectionUrls = new Set(GIFT_CATEGORIES.map((c) => c.url));
    const uniqueProductUrls = new Set<string>();
    for (const product of allProducts) {
      expect(collectionUrls.has(product.affiliateUrl)).toBe(false);
      expect(uniqueProductUrls.has(product.affiliateUrl)).toBe(false);
      uniqueProductUrls.add(product.affiliateUrl);
    }

    // Images supplied by owner are explicitly marked unverified-owner-authorized (not falsely confirmed),
    // while pending images remain blocked on public hosts.
    expect(mug?.imagePermission).toBe('unverified-owner-authorized');
    expect(canDisplayProductPhoto(mug!, '127.0.0.1')).toBe(true);
    expect(canDisplayProductPhoto(mug!, 'amigosecretofestivo.pages.dev')).toBe(true);
    expect(
      canDisplayProductPhoto(
        { imageSrc: '/produtos/caneca.webp', imagePermission: 'pending' },
        '127.0.0.1'
      )
    ).toBe(true);
    expect(
      canDisplayProductPhoto(
        { imageSrc: '/produtos/caneca.webp', imagePermission: 'pending' },
        'amigosecretofestivo.pages.dev'
      )
    ).toBe(false);
    expect(
      canDisplayProductPhoto(
        { imageSrc: '/produtos/caneca.webp', imagePermission: 'confirmed' },
        'amigosecretofestivo.pages.dev'
      )
    ).toBe(true);

    // Local product image validator rejects external URLs and path traversal
    expect(isValidLocalProductImage('/produtos/caneca.jpg')).toBe(true);
    expect(isValidLocalProductImage('/produtos/item.webp')).toBe(true);
    expect(isValidLocalProductImage('https://externo.com/foto.jpg')).toBe(false);
    expect(isValidLocalProductImage('/produtos/../segredo.jpg')).toBe(false);
    expect(isValidLocalProductImage(undefined)).toBe(false);
  });
});
