import {
  METRICS_ENDPOINT_PATH,
  validateMetricPayload,
  type MetricCategoryId,
  type MetricFilterId,
  type PixSupportPlacement,
  type ProductClickSurface,
  type ShowcaseEntrySource,
  type ValidatedMetricPayload,
} from '@shared/metrics';

export type { ShowcaseEntrySource, ProductClickSurface, PixSupportPlacement };

/**
 * Determina se o envio para /api/metrics deve ser disparado.
 * Em ambiente local (localhost / 127.0.0.1) não realiza chamadas de rede para
 * manter o preview 100% silencioso e independente de backend.
 */
export function shouldSendMetricsToEndpoint(hostname?: string): boolean {
  const host = hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
  if (!host) return false;
  return host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]';
}

export function serializeSafeMetricPayload(raw: unknown): string | null {
  const validated = validateMetricPayload(raw);
  if (!validated) return null;
  return JSON.stringify(validated);
}

function dispatchMetric(payload: ValidatedMetricPayload): void {
  try {
    const body = serializeSafeMetricPayload(payload);
    if (!body || !shouldSendMetricsToEndpoint()) return;

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const queued = navigator.sendBeacon(METRICS_ENDPOINT_PATH, blob);
      if (queued) return;
    }

    if (typeof fetch === 'function') {
      void fetch(METRICS_ENDPOINT_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
      }).catch(() => {
        // Falha silenciosa: métricas nunca podem impactar cliques ou navegação
      });
    }
  } catch {
    // Falha silenciosa garantida
  }
}

export function trackShowcaseView(source: ShowcaseEntrySource): void {
  const validated = validateMetricPayload({ type: 'showcase_view', source });
  if (validated) dispatchMetric(validated);
}

export function trackProductClick(params: {
  productId: string;
  category: MetricCategoryId;
  activeFilter: MetricFilterId;
  surface: ProductClickSurface;
}): void {
  const validated = validateMetricPayload({
    type: 'product_click',
    productId: params.productId,
    category: params.category,
    filter: params.activeFilter,
    surface: params.surface,
  });
  if (validated) dispatchMetric(validated);
}

export function trackCollectionClick(params: {
  category: MetricCategoryId;
  activeFilter: MetricFilterId;
}): void {
  const validated = validateMetricPayload({
    type: 'collection_click',
    category: params.category,
    filter: params.activeFilter,
  });
  if (validated) dispatchMetric(validated);
}

/**
 * Registra anonimamente a abertura da chave Pix (não representa pagamento).
 */
export function trackPixOpen(placement: PixSupportPlacement): void {
  const validated = validateMetricPayload({ type: 'pix_open', placement });
  if (validated) dispatchMetric(validated);
}

/**
 * Registra anonimamente a cópia da chave Pix (não representa pagamento).
 */
export function trackPixCopy(placement: PixSupportPlacement): void {
  const validated = validateMetricPayload({ type: 'pix_copy', placement });
  if (validated) dispatchMetric(validated);
}
