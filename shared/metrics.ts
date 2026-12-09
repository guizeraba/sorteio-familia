/**
 * Contrato compartilhado e validação estrita (allowlist) de métricas agregadas da vitrine.
 * Utilizado tanto no cliente quanto na Cloudflare Pages Function (functions/api/metrics.ts).
 *
 * Garantias de privacidade por construção:
 * - Rejeita quaisquer chaves extras ou valores fora das listas permitidas.
 * - Nunca aceita nomes de participantes, resultados, IPs, cookies, tokens ou fragmentos '#'.
 */

export const METRICS_APP_VERSION = '3.2' as const;
export const METRICS_ENDPOINT_PATH = '/api/metrics' as const;
export const METRICS_MAX_BODY_BYTES = 512;

export const ALLOWED_METRIC_TYPES = [
  'showcase_view',
  'product_click',
  'collection_click',
  'pix_open',
  'pix_copy',
] as const;

export const ALLOWED_ENTRY_SOURCES = ['reveal', 'home', 'direct'] as const;

export const ALLOWED_PIX_PLACEMENTS = ['home', 'reveal'] as const;

export const ALLOWED_CATEGORIES = ['ate-30', 'ate-50', 'ate-100', 'criativos'] as const;

export const ALLOWED_FILTERS = ['all', 'ate-30', 'ate-50', 'ate-100', 'criativos'] as const;

export const ALLOWED_CLICK_SURFACES = ['image', 'title', 'cta'] as const;

export const ALLOWED_PRODUCT_IDS = [
  'suporte',
  'luminaria',
  'cafeteira',
  'cinema',
  'caneca',
  'livro',
  'jbl-t110',
  'taco',
  'copo',
  'acuse',
  'lenovo',
  'quebra-cabeca',
  'porta-copos-bambu',
  'kit-ferramentas-46',
  'caixa-som-sabala',
  'mini-maquina-waffles',
] as const;

export type MetricEventType = (typeof ALLOWED_METRIC_TYPES)[number];
export type ShowcaseEntrySource = (typeof ALLOWED_ENTRY_SOURCES)[number];
export type PixSupportPlacement = (typeof ALLOWED_PIX_PLACEMENTS)[number];
export type MetricCategoryId = (typeof ALLOWED_CATEGORIES)[number];
export type MetricFilterId = (typeof ALLOWED_FILTERS)[number];
export type ProductClickSurface = (typeof ALLOWED_CLICK_SURFACES)[number];
export type AllowedProductId = (typeof ALLOWED_PRODUCT_IDS)[number];

export type ValidatedMetricPayload =
  | {
      type: 'showcase_view';
      source: ShowcaseEntrySource;
    }
  | {
      type: 'product_click';
      productId: AllowedProductId;
      category: MetricCategoryId;
      filter: MetricFilterId;
      surface: ProductClickSurface;
    }
  | {
      type: 'collection_click';
      category: MetricCategoryId;
      filter: MetricFilterId;
    }
  | {
      type: 'pix_open';
      placement: PixSupportPlacement;
    }
  | {
      type: 'pix_copy';
      placement: PixSupportPlacement;
    };

export interface AnalyticsEngineDataPointPayload {
  indexes: [MetricEventType];
  blobs: [string, string, string, string, string, string, string];
  doubles: [number];
}

const SOURCE_SET = new Set<string>(ALLOWED_ENTRY_SOURCES);
const PIX_PLACEMENT_SET = new Set<string>(ALLOWED_PIX_PLACEMENTS);
const CATEGORY_SET = new Set<string>(ALLOWED_CATEGORIES);
const FILTER_SET = new Set<string>(ALLOWED_FILTERS);
const SURFACE_SET = new Set<string>(ALLOWED_CLICK_SURFACES);
const PRODUCT_ID_SET = new Set<string>(ALLOWED_PRODUCT_IDS);

function hasExactKeys(obj: Record<string, unknown>, expectedKeys: readonly string[]): boolean {
  const keys = Object.keys(obj);
  if (keys.length !== expectedKeys.length) return false;
  return expectedKeys.every((key) => Object.prototype.hasOwnProperty.call(obj, key));
}

export function validateMetricPayload(raw: unknown): ValidatedMetricPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const eventType = record.type;

  if (eventType === 'showcase_view') {
    if (!hasExactKeys(record, ['type', 'source'])) return null;
    if (typeof record.source !== 'string' || !SOURCE_SET.has(record.source)) return null;
    return {
      type: 'showcase_view',
      source: record.source as ShowcaseEntrySource,
    };
  }

  if (eventType === 'product_click') {
    if (!hasExactKeys(record, ['type', 'productId', 'category', 'filter', 'surface'])) {
      return null;
    }
    if (
      typeof record.productId !== 'string' ||
      !PRODUCT_ID_SET.has(record.productId) ||
      typeof record.category !== 'string' ||
      !CATEGORY_SET.has(record.category) ||
      typeof record.filter !== 'string' ||
      !FILTER_SET.has(record.filter) ||
      typeof record.surface !== 'string' ||
      !SURFACE_SET.has(record.surface)
    ) {
      return null;
    }
    return {
      type: 'product_click',
      productId: record.productId as AllowedProductId,
      category: record.category as MetricCategoryId,
      filter: record.filter as MetricFilterId,
      surface: record.surface as ProductClickSurface,
    };
  }

  if (eventType === 'collection_click') {
    if (!hasExactKeys(record, ['type', 'category', 'filter'])) return null;
    if (
      typeof record.category !== 'string' ||
      !CATEGORY_SET.has(record.category) ||
      typeof record.filter !== 'string' ||
      !FILTER_SET.has(record.filter)
    ) {
      return null;
    }
    return {
      type: 'collection_click',
      category: record.category as MetricCategoryId,
      filter: record.filter as MetricFilterId,
    };
  }

  if (eventType === 'pix_open' || eventType === 'pix_copy') {
    if (!hasExactKeys(record, ['type', 'placement'])) return null;
    if (typeof record.placement !== 'string' || !PIX_PLACEMENT_SET.has(record.placement)) {
      return null;
    }
    return {
      type: eventType,
      placement: record.placement as PixSupportPlacement,
    };
  }

  return null;
}

/**
 * Converte um evento validado no formato fixo do Cloudflare Workers Analytics Engine:
 * - index1: tipo do evento
 * - blob1: event_type ('showcase_view' | 'product_click' | 'collection_click' | 'pix_open' | 'pix_copy')
 * - blob2: source ou placement ('reveal' | 'home' | 'direct' | '')
 * - blob3: product_id (id permitido | '')
 * - blob4: category ('ate-30' | 'ate-50' | 'ate-100' | 'criativos' | '')
 * - blob5: active_filter ('all' | 'ate-30' | 'ate-50' | 'ate-100' | 'criativos' | '')
 * - blob6: surface ('image' | 'title' | 'cta' | 'collection' | '')
 * - blob7: app_version ('3.2')
 * - double1: 1 (contador unitário)
 */
export function toAnalyticsEngineDataPoint(
  payload: ValidatedMetricPayload
): AnalyticsEngineDataPointPayload {
  if (payload.type === 'showcase_view') {
    return {
      indexes: ['showcase_view'],
      blobs: ['showcase_view', payload.source, '', '', '', '', METRICS_APP_VERSION],
      doubles: [1],
    };
  }

  if (payload.type === 'product_click') {
    return {
      indexes: ['product_click'],
      blobs: [
        'product_click',
        '',
        payload.productId,
        payload.category,
        payload.filter,
        payload.surface,
        METRICS_APP_VERSION,
      ],
      doubles: [1],
    };
  }

  if (payload.type === 'collection_click') {
    return {
      indexes: ['collection_click'],
      blobs: [
        'collection_click',
        '',
        '',
        payload.category,
        payload.filter,
        'collection',
        METRICS_APP_VERSION,
      ],
      doubles: [1],
    };
  }

  return {
    indexes: [payload.type],
    blobs: [payload.type, payload.placement, '', '', '', '', METRICS_APP_VERSION],
    doubles: [1],
  };
}
