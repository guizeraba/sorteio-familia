import {
  METRICS_MAX_BODY_BYTES,
  toAnalyticsEngineDataPoint,
  validateMetricPayload,
  type AnalyticsEngineDataPointPayload,
} from '../../shared/metrics';

export interface AnalyticsEngineDatasetBinding {
  writeDataPoint(point: AnalyticsEngineDataPointPayload): void;
}

export interface MetricsFunctionEnv {
  /** Binding do Workers Analytics Engine configurado na conta Cloudflare do proprietário. */
  VITRINE_METRICS?: AnalyticsEngineDatasetBinding;
}

export interface PagesFunctionContext {
  request: Request;
  env: MetricsFunctionEnv;
}

const NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function isAllowedSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * Endpoint privado somente de escrita (POST /api/metrics) para ingestão de eventos
 * agregados da vitrine no Cloudflare Workers Analytics Engine (plano gratuito).
 *
 * Não existe endpoint de leitura pública: a consulta dos dados é feita exclusivamente
 * pelo proprietário autenticado na conta Cloudflare (Dashboard ou SQL API com token).
 * Nenhum IP, cookie, User-Agent, nome, resultado ou fragmento privado é lido ou gravado.
 */
export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  try {
    if (!isAllowedSameOrigin(context.request)) {
      return new Response(null, { status: 403, headers: NO_STORE_HEADERS });
    }

    const contentLengthHeader = context.request.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (!Number.isFinite(declaredBytes) || declaredBytes > METRICS_MAX_BODY_BYTES) {
        return new Response(null, { status: 413, headers: NO_STORE_HEADERS });
      }
    }

    const rawText = await context.request.text();
    if (!rawText || new TextEncoder().encode(rawText).byteLength > METRICS_MAX_BODY_BYTES) {
      return new Response(null, { status: 400, headers: NO_STORE_HEADERS });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return new Response(null, { status: 400, headers: NO_STORE_HEADERS });
    }

    const validated = validateMetricPayload(parsed);
    if (!validated) {
      return new Response(null, { status: 400, headers: NO_STORE_HEADERS });
    }

    const dataset = context.env?.VITRINE_METRICS;
    if (dataset && typeof dataset.writeDataPoint === 'function') {
      dataset.writeDataPoint(toAnalyticsEngineDataPoint(validated));
    }

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch {
    // Falhas na coleta nunca podem prejudicar a navegação ou os cliques comerciais
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }
}

/**
 * Bloqueia explicitamente GET e qualquer outro método HTTP para garantir que
 * nenhum dado ou consulta fique acessível publicamente.
 */
export async function onRequest(): Promise<Response> {
  return new Response(null, {
    status: 405,
    headers: {
      ...NO_STORE_HEADERS,
      Allow: 'POST',
    },
  });
}
