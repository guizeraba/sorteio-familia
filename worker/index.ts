import { MAX_REQUEST_BODY_BYTES, validateDrawInput } from '../shared/validation';
import {
  generateOpaqueToken,
  isValidIdempotencyKey,
  isValidTokenFormat,
} from './crypto';
import {
  cleanupExpiredDraws,
  createDrawAtomic,
  deleteDrawByOrganizerToken,
  previewParticipantByToken,
  recoverDrawByOrganizerToken,
  revealParticipantByToken,
} from './db';
import { logSafeError } from './logger';

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  APP_SECRET: string;
  DRAW_CREATE_LIMITER: RateLimitBinding;
  REVEAL_LIMITER: RateLimitBinding;
  ORGANIZER_LIMITER: RateLimitBinding;
}

const API_SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function getClientRateKey(request: Request, bucket: string): string {
  const ip =
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'local';
  return `${bucket}:${ip}`;
}

function isSameOriginAllowed(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    const reqOrigin = new URL(request.url).origin;
    return origin === reqOrigin;
  } catch {
    return false;
  }
}

async function readJsonBodyLimited(
  request: Request
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return {
      ok: false,
      response: jsonResponse(
        { code: 'UNSUPPORTED_MEDIA_TYPE', error: 'Formato de requisição inválido.' },
        415
      ),
    };
  }

  const contentLength = Number(request.headers.get('Content-Length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    return {
      ok: false,
      response: jsonResponse(
        { code: 'PAYLOAD_TOO_LARGE', error: 'A lista enviada excede o tamanho máximo permitido.' },
        413
      ),
    };
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_REQUEST_BODY_BYTES) {
    return {
      ok: false,
      response: jsonResponse(
        { code: 'PAYLOAD_TOO_LARGE', error: 'A lista enviada excede o tamanho máximo permitido.' },
        413
      ),
    };
  }

  try {
    const text = new TextDecoder().decode(buffer);
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonResponse({ code: 'INVALID_JSON', error: 'Dados inválidos.' }, 400),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: jsonResponse({ code: 'INVALID_JSON', error: 'Dados inválidos.' }, 400),
    };
  }
}

async function checkRateLimit(
  limiter: RateLimitBinding | undefined,
  request: Request,
  bucket: string
): Promise<Response | null> {
  if (!limiter) return null;
  const { success } = await limiter.limit({ key: getClientRateKey(request, bucket) });
  if (!success) {
    return jsonResponse(
      {
        code: 'RATE_LIMITED',
        error: 'Muitas tentativas em sequência. Aguarde um minuto e tente novamente.',
      },
      429,
      { 'Retry-After': '60' }
    );
  }
  return null;
}

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === 'GET' && path === '/api/health') {
    return jsonResponse({ ok: true, version: '3.0.0' }, 200);
  }

  if (request.method !== 'POST') {
    return jsonResponse({ code: 'METHOD_NOT_ALLOWED', error: 'Método não permitido.' }, 405, {
      Allow: 'POST',
    });
  }

  if (!isSameOriginAllowed(request)) {
    return jsonResponse({ code: 'FORBIDDEN_ORIGIN', error: 'Origem não autorizada.' }, 403);
  }

  if (!env.APP_SECRET || env.APP_SECRET.length < 32) {
    logSafeError(path, 'MISSING_APP_SECRET', 500);
    return jsonResponse(
      { code: 'SERVER_MISCONFIGURED', error: 'Serviço temporariamente indisponível.' },
      500
    );
  }

  try {
    if (path === '/api/draws') {
      const limited = await checkRateLimit(env.DRAW_CREATE_LIMITER, request, 'draws');
      if (limited) return limited;

      const parsed = await readJsonBodyLimited(request);
      if (!parsed.ok) return parsed.response;

      const validated = validateDrawInput(
        parsed.data.names,
        parsed.data.eventTitle,
        parsed.data.ttlDays
      );
      if (!validated.ok) {
        return jsonResponse({ code: validated.code, error: validated.error }, 400);
      }

      const headerIdem = request.headers.get('Idempotency-Key')?.trim();
      const idempotencyKey = isValidIdempotencyKey(headerIdem)
        ? headerIdem
        : generateOpaqueToken(24);

      const result = await createDrawAtomic(env, {
        names: validated.names,
        removedDuplicatesCount: validated.removedDuplicatesCount,
        eventTitle: validated.eventTitle,
        ttlDays: validated.ttlDays,
        idempotencyKey,
      });

      if (!result.ok) {
        return jsonResponse({ code: result.code, error: result.error }, result.status);
      }
      return jsonResponse(result.data, 201);
    }

    if (path === '/api/reveal/preview') {
      const limited = await checkRateLimit(env.REVEAL_LIMITER, request, 'reveal-preview');
      if (limited) return limited;

      const parsed = await readJsonBodyLimited(request);
      if (!parsed.ok) return parsed.response;

      if (!isValidTokenFormat(parsed.data.token)) {
        return jsonResponse({ code: 'INVALID_TOKEN', error: 'Link inválido ou incompleto.' }, 400);
      }

      const result = await previewParticipantByToken(env, parsed.data.token);
      if (!result.ok) {
        return jsonResponse({ code: result.code, error: result.error }, result.status);
      }
      return jsonResponse(result.data, 200);
    }

    if (path === '/api/reveal') {
      const limited = await checkRateLimit(env.REVEAL_LIMITER, request, 'reveal');
      if (limited) return limited;

      const parsed = await readJsonBodyLimited(request);
      if (!parsed.ok) return parsed.response;

      if (!isValidTokenFormat(parsed.data.token)) {
        return jsonResponse({ code: 'INVALID_TOKEN', error: 'Link inválido ou incompleto.' }, 400);
      }

      const result = await revealParticipantByToken(env, parsed.data.token);
      if (!result.ok) {
        return jsonResponse({ code: result.code, error: result.error }, result.status);
      }
      return jsonResponse(result.data, 200);
    }

    if (path === '/api/organizer/recover') {
      const limited = await checkRateLimit(env.ORGANIZER_LIMITER, request, 'organizer-recover');
      if (limited) return limited;

      const parsed = await readJsonBodyLimited(request);
      if (!parsed.ok) return parsed.response;

      if (!isValidTokenFormat(parsed.data.token)) {
        return jsonResponse(
          { code: 'INVALID_TOKEN', error: 'Link de recuperação inválido.' },
          400
        );
      }

      const result = await recoverDrawByOrganizerToken(env, parsed.data.token);
      if (!result.ok) {
        return jsonResponse({ code: result.code, error: result.error }, result.status);
      }
      return jsonResponse(result.data, 200);
    }

    if (path === '/api/organizer/delete') {
      const limited = await checkRateLimit(env.ORGANIZER_LIMITER, request, 'organizer-delete');
      if (limited) return limited;

      const parsed = await readJsonBodyLimited(request);
      if (!parsed.ok) return parsed.response;

      if (!isValidTokenFormat(parsed.data.token)) {
        return jsonResponse(
          { code: 'INVALID_TOKEN', error: 'Link de recuperação inválido.' },
          400
        );
      }

      const result = await deleteDrawByOrganizerToken(env, parsed.data.token);
      if (!result.ok) {
        return jsonResponse({ code: result.code, error: result.error }, result.status);
      }
      return jsonResponse(result.data, 200);
    }

    return jsonResponse({ code: 'NOT_FOUND', error: 'Rota não encontrada.' }, 404);
  } catch {
    logSafeError(path, 'INTERNAL_ERROR', 500);
    return jsonResponse(
      {
        code: 'INTERNAL_ERROR',
        error: 'Não foi possível concluir a solicitação. Tente novamente em instantes.',
      },
      500
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      cleanupExpiredDraws(env.DB).catch(() => {
        logSafeError('/cron/cleanup', 'CLEANUP_ERROR', 500);
      })
    );
  },
} satisfies ExportedHandler<Env>;
