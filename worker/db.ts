import { performSingleCycleDraw } from '../shared/draw';
import type {
  AllowedTtlDays,
  CreateDrawResponse,
  OrganizerParticipantLink,
  RecoverDrawResponse,
  RevealPreviewResponse,
  RevealResultResponse,
} from '../shared/types';
import {
  decryptField,
  deriveAesGcmKey,
  encryptField,
  generateOpaqueToken,
  sha256Base64Url,
} from './crypto';

const PARTICIPANT_INSERT_CHUNK_SIZE = 12; // 12 * 6 = 72 bound params (<= 100 D1 limit)
const SECONDS_PER_DAY = 86_400;
const IDEMPOTENCY_VAULT_TTL_SECONDS = 3_600; // 1 hour retry window

export interface DrawEnv {
  DB: D1Database;
  APP_SECRET: string;
}

export interface D1QuotaSummary {
  rowsRead: number;
  rowsWritten: number;
  statements: number;
}

export function getUtcDateKey(epochSeconds: number): string {
  return new Date(epochSeconds * 1000).toISOString().slice(0, 10);
}

function buildMetricsIncrementStatement(
  db: D1Database,
  dateKey: string,
  deltas: {
    drawsCreated?: number;
    participantsTotal?: number;
    revealsCount?: number;
    recoveriesCount?: number;
    deletesCount?: number;
  }
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO daily_metrics (
        metric_date, draws_created, participants_total, reveals_count, recoveries_count, deletes_count
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(metric_date) DO UPDATE SET
        draws_created = draws_created + excluded.draws_created,
        participants_total = participants_total + excluded.participants_total,
        reveals_count = reveals_count + excluded.reveals_count,
        recoveries_count = recoveries_count + excluded.recoveries_count,
        deletes_count = deletes_count + excluded.deletes_count`
    )
    .bind(
      dateKey,
      deltas.drawsCreated ?? 0,
      deltas.participantsTotal ?? 0,
      deltas.revealsCount ?? 0,
      deltas.recoveriesCount ?? 0,
      deltas.deletesCount ?? 0
    );
}

async function deleteDrawById(db: D1Database, drawId: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM participants WHERE draw_id = ?').bind(drawId),
    db.prepare('DELETE FROM draws WHERE id = ?').bind(drawId),
  ]);
}

interface DrawRow {
  id: string;
  organizer_token_hash: string;
  idempotency_organizer_token_enc: string | null;
  event_title_enc: string | null;
  participant_count: number;
  created_at: number;
  expires_at: number;
}

interface ParticipantRow {
  display_order: number;
  token_enc: string;
  giver_name_enc: string;
}

interface RevealJoinRow {
  participant_id: number;
  draw_id: string;
  display_order: number;
  giver_name_enc: string;
  receiver_name_enc: string;
  revealed_once: number;
  event_title_enc: string | null;
  expires_at: number;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; error: string };

async function loadExistingIdempotentDraw(
  env: DrawEnv,
  idempotencyKey: string,
  idempotencyKeyHash: string,
  removedDuplicatesCount: number,
  nowSec: number
): Promise<ServiceResult<CreateDrawResponse> | null> {
  const existing = await env.DB.prepare(
    `SELECT id, idempotency_organizer_token_enc, event_title_enc, expires_at
     FROM draws
     WHERE idempotency_key_hash = ?`
  )
    .bind(idempotencyKeyHash)
    .first<Pick<DrawRow, 'id' | 'idempotency_organizer_token_enc' | 'event_title_enc' | 'expires_at'>>();

  if (!existing) return null;

  if (existing.expires_at <= nowSec) {
    await deleteDrawById(env.DB, existing.id);
    return {
      ok: false,
      status: 410,
      code: 'DRAW_EXPIRED',
      error: 'Este sorteio já expirou. Crie um novo sorteio.',
    };
  }

  if (!existing.idempotency_organizer_token_enc) {
    return {
      ok: false,
      status: 409,
      code: 'IDEMPOTENCY_WINDOW_EXPIRED',
      error: 'Esta solicitação já foi processada anteriormente.',
    };
  }

  const idemVaultKey = await deriveAesGcmKey(
    env.APP_SECRET,
    idempotencyKey,
    'idempotency-organizer-token-v1'
  );
  const organizerToken = await decryptField(
    idemVaultKey,
    existing.idempotency_organizer_token_enc,
    `draw:${existing.id}:idem-org-token`
  );

  const recovered = await recoverDrawInternal(env, organizerToken, nowSec, false);
  if (!recovered.ok) return recovered;

  return {
    ok: true,
    data: {
      drawId: recovered.data.drawId,
      organizerToken,
      eventTitle: recovered.data.eventTitle,
      expiresAt: recovered.data.expiresAt,
      removedDuplicatesCount,
      participants: recovered.data.participants,
    },
  };
}

export async function createDrawAtomic(
  env: DrawEnv,
  input: {
    names: string[];
    removedDuplicatesCount: number;
    eventTitle: string | null;
    ttlDays: AllowedTtlDays;
    idempotencyKey: string;
  },
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ServiceResult<CreateDrawResponse>> {
  const idempotencyKeyHash = await sha256Base64Url(input.idempotencyKey);

  // Fast-path idempotency check before crypto & insert work
  const preExisting = await loadExistingIdempotentDraw(
    env,
    input.idempotencyKey,
    idempotencyKeyHash,
    input.removedDuplicatesCount,
    nowSec
  );
  if (preExisting) return preExisting;

  const drawId = generateOpaqueToken(16);
  const organizerToken = generateOpaqueToken(24);
  const organizerTokenHash = await sha256Base64Url(organizerToken);
  const expiresAt = nowSec + input.ttlDays * SECONDS_PER_DAY;

  const [drawDataKey, organizerVaultKey, idemVaultKey] = await Promise.all([
    deriveAesGcmKey(env.APP_SECRET, drawId, 'draw-fields-v1'),
    deriveAesGcmKey(env.APP_SECRET, organizerToken, 'organizer-participant-tokens-v1'),
    deriveAesGcmKey(env.APP_SECRET, input.idempotencyKey, 'idempotency-organizer-token-v1'),
  ]);

  const [eventTitleEnc, idemOrgTokenEnc] = await Promise.all([
    input.eventTitle
      ? encryptField(drawDataKey, input.eventTitle, `draw:${drawId}:title`)
      : Promise.resolve(null),
    encryptField(idemVaultKey, organizerToken, `draw:${drawId}:idem-org-token`),
  ]);

  // Single-cycle CSPRNG draw returned in exact original displayOrder (0..n-1)
  const pairs = performSingleCycleDraw(input.names);

  const preparedParticipants = await Promise.all(
    pairs.map(async (pair) => {
      const participantToken = generateOpaqueToken(24);
      const [tokenHash, tokenEnc, giverEnc, receiverEnc] = await Promise.all([
        sha256Base64Url(participantToken),
        encryptField(
          organizerVaultKey,
          participantToken,
          `draw:${drawId}:p:${pair.displayOrder}:token`
        ),
        encryptField(drawDataKey, pair.giver, `draw:${drawId}:p:${pair.displayOrder}:giver`),
        encryptField(drawDataKey, pair.receiver, `draw:${drawId}:p:${pair.displayOrder}:receiver`),
      ]);

      return {
        displayOrder: pair.displayOrder,
        name: pair.giver,
        token: participantToken,
        tokenHash,
        tokenEnc,
        giverEnc,
        receiverEnc,
      };
    })
  );

  // Build atomic D1 batch respecting the 100-bound-parameter per query cap
  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO draws (
        id, organizer_token_hash, idempotency_key_hash, idempotency_organizer_token_enc,
        event_title_enc, participant_count, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      drawId,
      organizerTokenHash,
      idempotencyKeyHash,
      idemOrgTokenEnc,
      eventTitleEnc,
      preparedParticipants.length,
      nowSec,
      expiresAt
    ),
  ];

  for (let start = 0; start < preparedParticipants.length; start += PARTICIPANT_INSERT_CHUNK_SIZE) {
    const chunk = preparedParticipants.slice(start, start + PARTICIPANT_INSERT_CHUNK_SIZE);
    const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
    const bindings: (string | number)[] = [];
    for (const p of chunk) {
      bindings.push(drawId, p.displayOrder, p.tokenHash, p.tokenEnc, p.giverEnc, p.receiverEnc);
    }
    statements.push(
      env.DB.prepare(
        `INSERT INTO participants (
          draw_id, display_order, token_hash, token_enc, giver_name_enc, receiver_name_enc
        ) VALUES ${placeholders}`
      ).bind(...bindings)
    );
  }

  statements.push(
    buildMetricsIncrementStatement(env.DB, getUtcDateKey(nowSec), {
      drawsCreated: 1,
      participantsTotal: preparedParticipants.length,
    })
  );

  try {
    await env.DB.batch(statements);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE') && message.includes('idempotency_key_hash')) {
      // Concurrent race with identical Idempotency-Key: return the winning draw atomically
      const raced = await loadExistingIdempotentDraw(
        env,
        input.idempotencyKey,
        idempotencyKeyHash,
        input.removedDuplicatesCount,
        nowSec
      );
      if (raced) return raced;
    }
    throw err;
  }

  return {
    ok: true,
    data: {
      drawId,
      organizerToken,
      eventTitle: input.eventTitle,
      expiresAt,
      removedDuplicatesCount: input.removedDuplicatesCount,
      participants: preparedParticipants.map((p) => ({
        displayOrder: p.displayOrder,
        name: p.name,
        token: p.token,
      })),
    },
  };
}

async function recoverDrawInternal(
  env: DrawEnv,
  organizerToken: string,
  nowSec: number,
  recordMetric: boolean
): Promise<ServiceResult<RecoverDrawResponse>> {
  const organizerTokenHash = await sha256Base64Url(organizerToken);

  const draw = await env.DB.prepare(
    `SELECT id, event_title_enc, expires_at
     FROM draws
     WHERE organizer_token_hash = ?`
  )
    .bind(organizerTokenHash)
    .first<Pick<DrawRow, 'id' | 'event_title_enc' | 'expires_at'>>();

  if (!draw) {
    return {
      ok: false,
      status: 404,
      code: 'DRAW_NOT_FOUND',
      error: 'Sorteio não encontrado ou já excluído.',
    };
  }

  if (draw.expires_at <= nowSec) {
    await deleteDrawById(env.DB, draw.id);
    return {
      ok: false,
      status: 410,
      code: 'DRAW_EXPIRED',
      error: 'Este sorteio expirou e foi removido automaticamente.',
    };
  }

  const participantsRes = await env.DB.prepare(
    `SELECT display_order, token_enc, giver_name_enc
     FROM participants
     WHERE draw_id = ?
     ORDER BY display_order ASC`
  )
    .bind(draw.id)
    .all<ParticipantRow>();

  const [drawDataKey, organizerVaultKey] = await Promise.all([
    deriveAesGcmKey(env.APP_SECRET, draw.id, 'draw-fields-v1'),
    deriveAesGcmKey(env.APP_SECRET, organizerToken, 'organizer-participant-tokens-v1'),
  ]);

  const eventTitle = draw.event_title_enc
    ? await decryptField(drawDataKey, draw.event_title_enc, `draw:${draw.id}:title`)
    : null;

  const participants: OrganizerParticipantLink[] = await Promise.all(
    participantsRes.results.map(async (row) => {
      const [name, token] = await Promise.all([
        decryptField(drawDataKey, row.giver_name_enc, `draw:${draw.id}:p:${row.display_order}:giver`),
        decryptField(
          organizerVaultKey,
          row.token_enc,
          `draw:${draw.id}:p:${row.display_order}:token`
        ),
      ]);
      return {
        displayOrder: row.display_order,
        name,
        token,
      };
    })
  );

  if (recordMetric) {
    await buildMetricsIncrementStatement(env.DB, getUtcDateKey(nowSec), {
      recoveriesCount: 1,
    }).run();
  }

  return {
    ok: true,
    data: {
      drawId: draw.id,
      eventTitle,
      expiresAt: draw.expires_at,
      participants,
    },
  };
}

export async function recoverDrawByOrganizerToken(
  env: DrawEnv,
  organizerToken: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ServiceResult<RecoverDrawResponse>> {
  return recoverDrawInternal(env, organizerToken, nowSec, true);
}

export async function deleteDrawByOrganizerToken(
  env: DrawEnv,
  organizerToken: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ServiceResult<{ deleted: true }>> {
  const organizerTokenHash = await sha256Base64Url(organizerToken);

  const draw = await env.DB.prepare(
    `SELECT id FROM draws WHERE organizer_token_hash = ?`
  )
    .bind(organizerTokenHash)
    .first<{ id: string }>();

  if (!draw) {
    return {
      ok: false,
      status: 404,
      code: 'DRAW_NOT_FOUND',
      error: 'Sorteio não encontrado ou já excluído.',
    };
  }

  await env.DB.batch([
    env.DB.prepare('DELETE FROM participants WHERE draw_id = ?').bind(draw.id),
    env.DB.prepare('DELETE FROM draws WHERE id = ?').bind(draw.id),
    buildMetricsIncrementStatement(env.DB, getUtcDateKey(nowSec), {
      deletesCount: 1,
    }),
  ]);

  return { ok: true, data: { deleted: true } };
}

/**
 * Returns ONLY giver name, event title and expiration for the closed gift screen.
 * NEVER decrypts or transmits the drawn receiver before the user opens the gift box.
 */
export async function previewParticipantByToken(
  env: DrawEnv,
  participantToken: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ServiceResult<RevealPreviewResponse>> {
  const tokenHash = await sha256Base64Url(participantToken);

  const row = await env.DB.prepare(
    `SELECT
       p.id AS participant_id,
       p.draw_id AS draw_id,
       p.display_order AS display_order,
       p.giver_name_enc AS giver_name_enc,
       d.event_title_enc AS event_title_enc,
       d.expires_at AS expires_at
     FROM participants p
     INNER JOIN draws d ON d.id = p.draw_id
     WHERE p.token_hash = ?`
  )
    .bind(tokenHash)
    .first<Omit<RevealJoinRow, 'receiver_name_enc' | 'revealed_once'>>();

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'LINK_NOT_FOUND',
      error: 'Este link não existe, está incompleto ou o sorteio foi excluído.',
    };
  }

  if (row.expires_at <= nowSec) {
    await deleteDrawById(env.DB, row.draw_id);
    return {
      ok: false,
      status: 410,
      code: 'DRAW_EXPIRED',
      error: 'Este sorteio expirou e foi removido automaticamente.',
    };
  }

  const drawDataKey = await deriveAesGcmKey(env.APP_SECRET, row.draw_id, 'draw-fields-v1');
  const [giver, eventTitle] = await Promise.all([
    decryptField(drawDataKey, row.giver_name_enc, `draw:${row.draw_id}:p:${row.display_order}:giver`),
    row.event_title_enc
      ? decryptField(drawDataKey, row.event_title_enc, `draw:${row.draw_id}:title`)
      : Promise.resolve(null),
  ]);

  return {
    ok: true,
    data: {
      giver,
      eventTitle,
      expiresAt: row.expires_at,
    },
  };
}

/**
 * Reveals the drawn receiver ONLY when the participant explicitly opens the gift box.
 */
export async function revealParticipantByToken(
  env: DrawEnv,
  participantToken: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ServiceResult<RevealResultResponse>> {
  const tokenHash = await sha256Base64Url(participantToken);

  const row = await env.DB.prepare(
    `SELECT
       p.id AS participant_id,
       p.draw_id AS draw_id,
       p.display_order AS display_order,
       p.giver_name_enc AS giver_name_enc,
       p.receiver_name_enc AS receiver_name_enc,
       p.revealed_once AS revealed_once,
       d.event_title_enc AS event_title_enc,
       d.expires_at AS expires_at
     FROM participants p
     INNER JOIN draws d ON d.id = p.draw_id
     WHERE p.token_hash = ?`
  )
    .bind(tokenHash)
    .first<RevealJoinRow>();

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'LINK_NOT_FOUND',
      error: 'Este link não existe, está incompleto ou o sorteio foi excluído.',
    };
  }

  if (row.expires_at <= nowSec) {
    await deleteDrawById(env.DB, row.draw_id);
    return {
      ok: false,
      status: 410,
      code: 'DRAW_EXPIRED',
      error: 'Este sorteio expirou e foi removido automaticamente.',
    };
  }

  const drawDataKey = await deriveAesGcmKey(env.APP_SECRET, row.draw_id, 'draw-fields-v1');
  const [giver, receiver, eventTitle] = await Promise.all([
    decryptField(drawDataKey, row.giver_name_enc, `draw:${row.draw_id}:p:${row.display_order}:giver`),
    decryptField(
      drawDataKey,
      row.receiver_name_enc,
      `draw:${row.draw_id}:p:${row.display_order}:receiver`
    ),
    row.event_title_enc
      ? decryptField(drawDataKey, row.event_title_enc, `draw:${row.draw_id}:title`)
      : Promise.resolve(null),
  ]);

  if (row.revealed_once === 0) {
    await env.DB.batch([
      env.DB.prepare(
        'UPDATE participants SET revealed_once = 1 WHERE id = ? AND revealed_once = 0'
      ).bind(row.participant_id),
      buildMetricsIncrementStatement(env.DB, getUtcDateKey(nowSec), {
        revealsCount: 1,
      }),
    ]);
  }

  return {
    ok: true,
    data: {
      giver,
      receiver,
      eventTitle,
      expiresAt: row.expires_at,
    },
  };
}

/**
 * Scheduled maintenance job:
 * 1. Deletes expired draws and their participants in bounded indexed batches.
 * 2. Scrubs short-lived idempotency vaults older than 1 hour.
 */
export async function cleanupExpiredDraws(
  db: D1Database,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<{ deletedDraws: number; scrubbedIdempotencyRows: number }> {
  let deletedDraws = 0;

  // Process expired draws in indexed batches of 50 to stay within D1 parameter & CPU limits
  for (let round = 0; round < 10; round++) {
    const expired = await db
      .prepare('SELECT id FROM draws WHERE expires_at <= ? LIMIT 50')
      .bind(nowSec)
      .all<{ id: string }>();

    if (expired.results.length === 0) break;

    const ids = expired.results.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(', ');

    await db.batch([
      db.prepare(`DELETE FROM participants WHERE draw_id IN (${placeholders})`).bind(...ids),
      db.prepare(`DELETE FROM draws WHERE id IN (${placeholders})`).bind(...ids),
    ]);

    deletedDraws += ids.length;
    if (ids.length < 50) break;
  }

  const scrubCutoff = nowSec - IDEMPOTENCY_VAULT_TTL_SECONDS;
  const scrubResult = await db
    .prepare(
      `UPDATE draws
       SET idempotency_organizer_token_enc = NULL
       WHERE idempotency_organizer_token_enc IS NOT NULL AND created_at <= ?`
    )
    .bind(scrubCutoff)
    .run();

  return {
    deletedDraws,
    scrubbedIdempotencyRows: scrubResult.meta?.changes ?? 0,
  };
}
