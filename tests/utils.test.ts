import fs from 'node:fs';
import path from 'node:path';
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
  CATALOG_EXPANSION_PLAN,
  CATALOG_FILTERS,
  CATALOG_PRODUCTS,
  formatPriceBrl,
  formatRatingScore,
  formatReviewCount,
  formatVerifiedDate,
  getCatalogCategoryCounts,
  getProductHighlightLabel,
  getValidCatalogProducts,
  hasVerifiedPrice,
  hasVerifiedRating,
  isValidLocalProductImage,
  isValidVerifiedDate,
} from '../src/config/catalog';
import { parseAppRoute } from '../src/utils/routing';
import { PIX_RANDOM_KEY } from '../src/config/features';
import {
  ALLOWED_PRODUCT_IDS,
  toAnalyticsEngineDataPoint,
  validateMetricPayload,
  type AnalyticsEngineDataPointPayload,
} from '../shared/metrics';
import { onRequest, onRequestPost } from '../functions/api/metrics';
import { serializeSafeMetricPayload, shouldSendMetricsToEndpoint } from '../src/utils/metrics';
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
    expect(allProducts).toHaveLength(16);
    expect(getValidCatalogProducts('ate-30')).toHaveLength(4);
    expect(getValidCatalogProducts('ate-50')).toHaveLength(4);
    expect(getValidCatalogProducts('ate-100')).toHaveLength(4);
    expect(getValidCatalogProducts('criativos')).toHaveLength(4);

    // Verify all 16 IDs are unique, all local image files exist, and all 4 new official links match
    const uniqueIds = new Set(allProducts.map((p) => p.id));
    expect(uniqueIds.size).toBe(16);

    const byId = new Map(allProducts.map((p) => [p.id, p]));
    expect(byId.get('porta-copos-bambu')?.affiliateUrl).toBe('https://meli.la/1PxfmQX');
    expect(byId.get('porta-copos-bambu')?.category).toBe('ate-30');
    expect(byId.get('kit-ferramentas-46')?.affiliateUrl).toBe('https://meli.la/311zvCx');
    expect(byId.get('kit-ferramentas-46')?.category).toBe('ate-50');
    expect(byId.get('caixa-som-sabala')?.affiliateUrl).toBe('https://meli.la/2QwZfj1');
    expect(byId.get('caixa-som-sabala')?.category).toBe('ate-100');
    expect(byId.get('mini-maquina-waffles')?.affiliateUrl).toBe('https://meli.la/2nLt8Nx');
    expect(byId.get('mini-maquina-waffles')?.category).toBe('criativos');
    expect(byId.get('mini-maquina-waffles')?.shortDescription).toContain('127 V');

    // Preserves existing 12 official links
    expect(byId.get('suporte')?.affiliateUrl).toBe('https://meli.la/2GBbe5m');
    expect(byId.get('luminaria')?.affiliateUrl).toBe('https://meli.la/2iQaeNE');
    expect(byId.get('cafeteira')?.affiliateUrl).toBe('https://meli.la/2zJYYd6');
    expect(byId.get('cinema')?.affiliateUrl).toBe('https://meli.la/1TsaBkB');
    expect(byId.get('caneca')?.affiliateUrl).toBe('https://meli.la/1DGnaJW');
    expect(byId.get('livro')?.affiliateUrl).toBe('https://meli.la/2xrUstq');
    expect(byId.get('jbl-t110')?.affiliateUrl).toBe('https://meli.la/2FpsjWA');
    expect(byId.get('jbl-t110')?.category).toBe('ate-100');
    expect(byId.get('jbl-t110')?.name).toBe('Fone de ouvido JBL T110');
    expect(byId.get('granado')).toBeUndefined();
    expect(byId.get('taco')?.affiliateUrl).toBe('https://meli.la/1GNofBq');
    expect(byId.get('copo')?.affiliateUrl).toBe('https://meli.la/1HEpx2e');
    expect(byId.get('acuse')?.affiliateUrl).toBe('https://meli.la/2wgp4mL');
    expect(byId.get('lenovo')?.affiliateUrl).toBe('https://meli.la/2F8LJvB');
    expect(byId.get('quebra-cabeca')?.affiliateUrl).toBe('https://meli.la/1v3pHSu');

    const mug = CATALOG_PRODUCTS.find((p) => p.id === 'caneca');
    expect(mug).toBeDefined();
    expect(mug?.name).toBe('Caneca personalizada de porcelana');
    expect(mug?.category).toBe('ate-30');
    expect(mug?.affiliateUrl).toBe('https://meli.la/1DGnaJW');

    // Individual product URLs must be unique, not collide with the 4 collection URLs, and images must exist
    const collectionUrls = new Set(GIFT_CATEGORIES.map((c) => c.url));
    const uniqueProductUrls = new Set<string>();
    for (const product of allProducts) {
      expect(collectionUrls.has(product.affiliateUrl)).toBe(false);
      expect(uniqueProductUrls.has(product.affiliateUrl)).toBe(false);
      uniqueProductUrls.add(product.affiliateUrl);
      expect(product.imageSrc).toBeDefined();
      const diskPath = path.resolve(process.cwd(), 'public', product.imageSrc!.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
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

  it('validates optional verified market data guards and catalog expansion completeness', () => {
    expect(getCatalogCategoryCounts()).toEqual({
      'ate-30': 4,
      'ate-50': 4,
      'ate-100': 4,
      criativos: 4,
    });
    expect(CATALOG_EXPANSION_PLAN.currentPerCategory).toBe(4);
    expect(CATALOG_EXPANSION_PLAN.targetPerCategory).toBe(4);
    expect(CATALOG_EXPANSION_PLAN.plannedNewSlotsByCategory).toEqual({
      'ate-30': 0,
      'ate-50': 0,
      'ate-100': 0,
      criativos: 0,
    });

    // Server metric product allowlist matches all 16 catalog products exactly
    expect(ALLOWED_PRODUCT_IDS).toHaveLength(16);
    expect([...ALLOWED_PRODUCT_IDS].sort()).toEqual(CATALOG_PRODUCTS.map((p) => p.id).sort());

    // No product publishes unverified price or rating by default, and no copy uses em/en dashes
    for (const product of CATALOG_PRODUCTS) {
      expect(hasVerifiedPrice(product)).toBe(false);
      expect(hasVerifiedRating(product)).toBe(false);
      expect(getProductHighlightLabel(product).length).toBeGreaterThan(0);
      expect(product.name).not.toMatch(/[—–]/);
      expect(product.shortDescription).not.toMatch(/[—–]/);
      expect(product.benefitBadge ?? '').not.toMatch(/[—–]/);
      expect(product.imageWidth).toBeGreaterThan(0);
      expect(product.imageHeight).toBeGreaterThan(0);
    }

    expect(isValidVerifiedDate('2026-12-08')).toBe(true);
    expect(isValidVerifiedDate('2026-02-30')).toBe(false);
    expect(isValidVerifiedDate('08/12/2026')).toBe(false);
    expect(isValidVerifiedDate('')).toBe(false);

    expect(hasVerifiedPrice({ priceBrl: 49.9, verifiedAt: '2026-12-08' })).toBe(true);
    expect(hasVerifiedPrice({ priceBrl: 49.9 })).toBe(false);
    expect(hasVerifiedPrice({ priceBrl: 0, verifiedAt: '2026-12-08' })).toBe(false);
    expect(hasVerifiedPrice({ priceBrl: -10, verifiedAt: '2026-12-08' })).toBe(false);

    expect(hasVerifiedRating({ rating: 4.8, reviewCount: 124, verifiedAt: '2026-12-08' })).toBe(
      true
    );
    expect(hasVerifiedRating({ rating: 4.8, reviewCount: 124 })).toBe(false);
    expect(hasVerifiedRating({ rating: 5.1, reviewCount: 10, verifiedAt: '2026-12-08' })).toBe(
      false
    );
    expect(hasVerifiedRating({ rating: 4.5, reviewCount: 0, verifiedAt: '2026-12-08' })).toBe(
      false
    );

    expect(formatPriceBrl(49.9).replace(/\u00A0/g, ' ')).toBe('R$ 49,90');
    expect(formatRatingScore(4.8)).toBe('4,8');
    expect(formatReviewCount(1)).toBe('1 avaliação');
    expect(formatReviewCount(1240)).toBe('1.240 avaliações');
    expect(formatVerifiedDate('2026-12-08')).toBe('08/12/2026');
  });

  it('enforces strict server-side metric allowlist, write-only Cloudflare Function, and route compatibility', async () => {
    expect(shouldSendMetricsToEndpoint('127.0.0.1')).toBe(false);
    expect(shouldSendMetricsToEndpoint('localhost')).toBe(false);
    expect(shouldSendMetricsToEndpoint('amigosecretofestivo.pages.dev')).toBe(true);

    // Valid allowlisted payloads serialize and map cleanly to Analytics Engine data points
    const validView = validateMetricPayload({ type: 'showcase_view', source: 'reveal' });
    expect(validView).toEqual({ type: 'showcase_view', source: 'reveal' });
    expect(toAnalyticsEngineDataPoint(validView!)).toEqual({
      indexes: ['showcase_view'],
      blobs: ['showcase_view', 'reveal', '', '', '', '', '3.2'],
      doubles: [1],
    });

    const validClick = validateMetricPayload({
      type: 'product_click',
      productId: 'caneca',
      category: 'ate-30',
      filter: 'all',
      surface: 'cta',
    });
    expect(validClick).toEqual({
      type: 'product_click',
      productId: 'caneca',
      category: 'ate-30',
      filter: 'all',
      surface: 'cta',
    });
    expect(toAnalyticsEngineDataPoint(validClick!)).toEqual({
      indexes: ['product_click'],
      blobs: ['product_click', '', 'caneca', 'ate-30', 'all', 'cta', '3.2'],
      doubles: [1],
    });

    const validJblClick = validateMetricPayload({
      type: 'product_click',
      productId: 'jbl-t110',
      category: 'ate-100',
      filter: 'ate-100',
      surface: 'cta',
    });
    expect(validJblClick).toEqual({
      type: 'product_click',
      productId: 'jbl-t110',
      category: 'ate-100',
      filter: 'ate-100',
      surface: 'cta',
    });
    expect(
      validateMetricPayload({
        type: 'product_click',
        productId: 'granado',
        category: 'ate-100',
        filter: 'all',
        surface: 'cta',
      })
    ).toBeNull();

    // Cloudflare Pages _routes.json restricts Function execution strictly to /api/metrics
    const routesPath = path.resolve(process.cwd(), 'public', '_routes.json');
    const routesConfig = JSON.parse(fs.readFileSync(routesPath, 'utf-8')) as {
      version: number;
      include: string[];
      exclude: string[];
    };
    expect(routesConfig).toEqual({
      version: 1,
      include: ['/api/metrics'],
      exclude: [],
    });

    // Rejects extra keys (PII smuggling), unknown IDs, or malformed structures
    expect(
      validateMetricPayload({ type: 'showcase_view', source: 'reveal', giver: 'Maria' })
    ).toBeNull();
    expect(
      serializeSafeMetricPayload({
        type: 'product_click',
        productId: 'nome-privado',
        category: 'ate-30',
        filter: 'all',
        surface: 'cta',
      })
    ).toBeNull();
    expect(validateMetricPayload(['showcase_view'])).toBeNull();

    // Server-side Cloudflare Pages Function: GET / non-POST blocked (no public query endpoint)
    const getRes = await onRequest();
    expect(getRes.status).toBe(405);
    expect(getRes.headers.get('allow')).toBe('POST');

    // Valid POST writes only anonymous data point and never sets cookies
    const written: AnalyticsEngineDataPointPayload[] = [];
    const postValid = await onRequestPost({
      request: new Request('https://amigosecretofestivo.pages.dev/api/metrics', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://amigosecretofestivo.pages.dev',
        },
        body: JSON.stringify({
          type: 'collection_click',
          category: 'ate-50',
          filter: 'ate-50',
        }),
      }),
      env: {
        VITRINE_METRICS: {
          writeDataPoint: (point) => {
            written.push(point);
          },
        },
      },
    });
    expect(postValid.status).toBe(204);
    expect(postValid.headers.get('set-cookie')).toBeNull();
    expect(written).toEqual([
      {
        indexes: ['collection_click'],
        blobs: ['collection_click', '', '', 'ate-50', 'ate-50', 'collection', '3.2'],
        doubles: [1],
      },
    ]);

    // Invalid payload with extra field or cross-origin request is rejected without writing
    const postSmuggled = await onRequestPost({
      request: new Request('https://amigosecretofestivo.pages.dev/api/metrics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'showcase_view', source: 'reveal', ip: '1.2.3.4' }),
      }),
      env: {
        VITRINE_METRICS: {
          writeDataPoint: () => {
            throw new Error('should not write invalid payload');
          },
        },
      },
    });
    expect(postSmuggled.status).toBe(400);

    const postCrossOrigin = await onRequestPost({
      request: new Request('https://amigosecretofestivo.pages.dev/api/metrics', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example',
        },
        body: JSON.stringify({ type: 'showcase_view', source: 'direct' }),
      }),
      env: {},
    });
    expect(postCrossOrigin.status).toBe(403);

    // Missing binding or binding exception fails safely with 204
    const postFailingBinding = await onRequestPost({
      request: new Request('https://amigosecretofestivo.pages.dev/api/metrics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'showcase_view', source: 'home' }),
      }),
      env: {
        VITRINE_METRICS: {
          writeDataPoint: () => {
            throw new Error('simulated quota limit');
          },
        },
      },
    });
    expect(postFailingBinding.status).toBe(204);

    // Pix voluntary support key and anonymous interaction metrics (never treated as payments)
    expect(PIX_RANDOM_KEY).toBe('a3f00eec-93e8-4d5b-a813-0286fac72d1c');

    const validPixOpen = validateMetricPayload({ type: 'pix_open', placement: 'home' });
    expect(validPixOpen).toEqual({ type: 'pix_open', placement: 'home' });
    expect(toAnalyticsEngineDataPoint(validPixOpen!)).toEqual({
      indexes: ['pix_open'],
      blobs: ['pix_open', 'home', '', '', '', '', '3.2'],
      doubles: [1],
    });

    const validPixCopy = validateMetricPayload({ type: 'pix_copy', placement: 'reveal' });
    expect(validPixCopy).toEqual({ type: 'pix_copy', placement: 'reveal' });
    expect(toAnalyticsEngineDataPoint(validPixCopy!)).toEqual({
      indexes: ['pix_copy'],
      blobs: ['pix_copy', 'reveal', '', '', '', '', '3.2'],
      doubles: [1],
    });

    // Rejects invalid placements or extra fields (e.g. amount / payer info) on Pix metrics
    expect(validateMetricPayload({ type: 'pix_open', placement: 'checkout' })).toBeNull();
    expect(
      validateMetricPayload({ type: 'pix_copy', placement: 'home', amount: 5 })
    ).toBeNull();

    // Server-side Cloudflare Pages Function accepts anonymous pix_copy cleanly
    const pixWritten: AnalyticsEngineDataPointPayload[] = [];
    const postPixCopy = await onRequestPost({
      request: new Request('https://amigosecretofestivo.pages.dev/api/metrics', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://amigosecretofestivo.pages.dev',
        },
        body: JSON.stringify({ type: 'pix_copy', placement: 'reveal' }),
      }),
      env: {
        VITRINE_METRICS: {
          writeDataPoint: (point) => {
            pixWritten.push(point);
          },
        },
      },
    });
    expect(postPixCopy.status).toBe(204);
    expect(pixWritten).toEqual([
      {
        indexes: ['pix_copy'],
        blobs: ['pix_copy', 'reveal', '', '', '', '', '3.2'],
        doubles: [1],
      },
    ]);

    // Route parsing supports /presentes, #/presentes, and preserves private #/r/ links
    expect(parseAppRoute('/presentes', '').route).toEqual({ kind: 'gifts' });
    expect(parseAppRoute('/presentes/', '').route).toEqual({ kind: 'gifts' });
    expect(parseAppRoute('/', '#/presentes').route).toEqual({ kind: 'gifts' });

    const revealPayload = encodeStaticRevealPayload({
      giver: 'Ana',
      receiver: 'Carlos',
      eventTitle: null,
    });
    expect(parseAppRoute('/', `#/r/${revealPayload}`).route).toEqual({
      kind: 'participant',
      data: { giver: 'Ana', receiver: 'Carlos', eventTitle: null },
    });
  });

  it('keeps WebSite structured data and og:site_name aligned for Google Site Names', () => {
    const htmlPath = path.resolve(process.cwd(), 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');

    expect(html).toContain('<meta property="og:site_name" content="Amigo Secreto Festivo" />');
    expect(html).toContain('<link rel="canonical" href="https://amigosecretofestivo.pages.dev/" />');

    const jsonLdMatch = html.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
    );
    expect(jsonLdMatch).not.toBeNull();
    const parsed = JSON.parse(jsonLdMatch![1]);
    const graph = parsed['@graph'] as Array<Record<string, unknown>>;
    const websiteNode = graph.find((node) => node['@type'] === 'WebSite');
    const webAppNode = graph.find((node) => node['@type'] === 'WebApplication');
    const faqNode = graph.find((node) => node['@type'] === 'FAQPage');

    expect(websiteNode).toBeDefined();
    expect(websiteNode?.name).toBe('Amigo Secreto Festivo');
    expect(websiteNode?.url).toBe('https://amigosecretofestivo.pages.dev/');
    expect(webAppNode).toBeDefined();
    expect(faqNode).toBeDefined();
  });
});
