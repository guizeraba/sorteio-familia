import type {
  ApiErrorResponse,
  CreateDrawRequest,
  CreateDrawResponse,
  DeleteDrawResponse,
  RecoverDrawResponse,
  RevealPreviewResponse,
  RevealResultResponse,
} from '@shared/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(
  path: string,
  body: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...extraHeaders,
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiClientError(
      'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.',
      0,
      'NETWORK_ERROR'
    );
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errObj = parsed as Partial<ApiErrorResponse> | null;
    throw new ApiClientError(
      errObj?.error || 'Não foi possível concluir a solicitação. Tente novamente.',
      response.status,
      errObj?.code || 'HTTP_ERROR'
    );
  }

  return parsed as T;
}

export function generateIdempotencyKey(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function apiCreateDraw(
  payload: CreateDrawRequest,
  idempotencyKey: string
): Promise<CreateDrawResponse> {
  return postJson<CreateDrawResponse>('/api/draws', payload, {
    'Idempotency-Key': idempotencyKey,
  });
}

export function apiRecoverDraw(token: string): Promise<RecoverDrawResponse> {
  return postJson<RecoverDrawResponse>('/api/organizer/recover', { token });
}

export function apiDeleteDraw(token: string): Promise<DeleteDrawResponse> {
  return postJson<DeleteDrawResponse>('/api/organizer/delete', { token });
}

export function apiPreviewParticipant(token: string): Promise<RevealPreviewResponse> {
  return postJson<RevealPreviewResponse>('/api/reveal/preview', { token });
}

export function apiRevealParticipant(token: string): Promise<RevealResultResponse> {
  return postJson<RevealResultResponse>('/api/reveal', { token });
}
