import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import type {
  CreateDrawResponse,
  RecoverDrawResponse,
  RevealPreviewResponse,
  RevealResultResponse,
} from '../shared/types';
import { cleanupExpiredDraws, createDrawAtomic } from '../worker/db';
import { handleApiRequest, type Env, type RateLimitBinding } from '../worker/index';

const TEST_APP_SECRET = 'integration-test-secret-at-least-32-chars-long-9876543210';

function createMemoryLimiter(limit: number): RateLimitBinding {
  const counts = new Map<string, number>();
  return {
    async limit({ key }) {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return { success: next <= limit };
    },
  };
}

describe('Worker + D1 integration, concurrency, security, expiration, and quota checks', () => {
  let disposeProxy: (() => Promise<void>) | null = null;
  let db: D1Database;

  function makeEnv(overrides?: Partial<Env>): Env {
    return {
      ASSETS: { fetch: async () => new Response('ok') } as unknown as Fetcher,
      DB: db,
      APP_SECRET: TEST_APP_SECRET,
      DRAW_CREATE_LIMITER: createMemoryLimiter(100),
      REVEAL_LIMITER: createMemoryLimiter(200),
      ORGANIZER_LIMITER: createMemoryLimiter(200),
      ...overrides,
    };
  }

  function postApi(
    pathname: string,
    body: unknown,
    env: Env,
    headers?: Record<string, string>
  ): Promise<Response> {
    const req = new Request(`https://amigo-secreto-festivo.workers.dev${pathname}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://amigo-secreto-festivo.workers.dev',
        'CF-Connecting-IP': '203.0.113.10',
        ...headers,
      },
      body: JSON.stringify(body),
    });
    return handleApiRequest(req, env);
  }

  beforeAll(async () => {
    const proxy = await getPlatformProxy<{ DB: D1Database }>({
      configPath: path.resolve(__dirname, '../wrangler.jsonc'),
      persist: false,
    });
    disposeProxy = proxy.dispose;
    db = proxy.env.DB;

    const migrationSql = fs.readFileSync(
      path.resolve(__dirname, '../migrations/0001_init.sql'),
      'utf8'
    );
    const statements = migrationSql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.toUpperCase().startsWith('PRAGMA'));

    for (const sql of statements) {
      await db.prepare(sql).run();
    }
  });

  afterAll(async () => {
    if (disposeProxy) {
      await disposeProxy();
    }
  });

  it('creates draw atomically, preserves input order, encrypts at rest, and separates preview from reveal', async () => {
    const env = makeEnv();
    const names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Érica', 'ana'];

    const createRes = await postApi(
      '/api/draws',
      { names, eventTitle: 'Natal da Família', ttlDays: 30 },
      env,
      { 'Idempotency-Key': 'idem-test-key-0000000001' }
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('Cache-Control')).toContain('no-store');
    expect(createRes.headers.get('X-Frame-Options')).toBe('DENY');
    expect(createRes.headers.get('Referrer-Policy')).toBe('no-referrer');

    const created = (await createRes.json()) as CreateDrawResponse;
    expect(created.removedDuplicatesCount).toBe(1);
    expect(created.eventTitle).toBe('Natal da Família');
    expect(created.participants.map((p) => p.name)).toEqual([
      'Ana',
      'Bruno',
      'Carla',
      'Diego',
      'Érica',
    ]);

    // Verify D1 stores ZERO plaintext names or raw tokens
    const rawDraw = await db
      .prepare('SELECT * FROM draws WHERE id = ?')
      .bind(created.drawId)
      .first<Record<string, unknown>>();
    expect(rawDraw).toBeTruthy();
    expect(JSON.stringify(rawDraw)).not.toContain('Natal da Família');
    expect(JSON.stringify(rawDraw)).not.toContain(created.organizerToken);

    const rawParticipants = await db
      .prepare('SELECT * FROM participants WHERE draw_id = ?')
      .bind(created.drawId)
      .all<Record<string, unknown>>();
    expect(rawParticipants.results).toHaveLength(5);
    const serializedParticipants = JSON.stringify(rawParticipants.results);
    for (const p of created.participants) {
      expect(serializedParticipants).not.toContain(p.name);
      expect(serializedParticipants).not.toContain(p.token);
    }

    // Preview MUST NOT return receiver and MUST NOT increment reveals_count
    const firstParticipant = created.participants[0]!;
    const previewRes = await postApi('/api/reveal/preview', { token: firstParticipant.token }, env);
    expect(previewRes.status).toBe(200);
    const previewBody = (await previewRes.json()) as RevealPreviewResponse & { receiver?: string };
    expect(previewBody.giver).toBe('Ana');
    expect(previewBody.eventTitle).toBe('Natal da Família');
    expect('receiver' in previewBody).toBe(false);

    const metricsBeforeReveal = await db
      .prepare('SELECT SUM(reveals_count) AS total FROM daily_metrics')
      .first<{ total: number }>();
    expect(metricsBeforeReveal?.total ?? 0).toBe(0);

    // Reveal all 5 participants and confirm valid single cycle
    const pairMap = new Map<string, string>();
    for (const p of created.participants) {
      const revealRes = await postApi('/api/reveal', { token: p.token }, env);
      expect(revealRes.status).toBe(200);
      const revealed = (await revealRes.json()) as RevealResultResponse;
      expect(revealed.giver).toBe(p.name);
      expect(revealed.receiver).not.toBe(p.name);
      pairMap.set(revealed.giver, revealed.receiver);
    }

    // Re-opening an already opened link still returns the same receiver without double-counting reveals
    const repeatReveal = await postApi('/api/reveal', { token: firstParticipant.token }, env);
    expect(repeatReveal.status).toBe(200);

    const metricsAfterReveal = await db
      .prepare('SELECT SUM(reveals_count) AS total FROM daily_metrics')
      .first<{ total: number }>();
    expect(metricsAfterReveal?.total).toBe(5);

    // Verify Hamiltonian cycle length = 5
    let curr = 'Ana';
    let steps = 0;
    do {
      curr = pairMap.get(curr)!;
      steps++;
    } while (curr !== 'Ana' && steps <= 6);
    expect(steps).toBe(5);

    // Organizer recovery returns identical tokens in identical display order, never receivers
    const recoverRes = await postApi(
      '/api/organizer/recover',
      { token: created.organizerToken },
      env
    );
    expect(recoverRes.status).toBe(200);
    const recovered = (await recoverRes.json()) as RecoverDrawResponse;
    expect(recovered.drawId).toBe(created.drawId);
    expect(recovered.participants).toEqual(created.participants);
    expect(JSON.stringify(recovered)).not.toContain('receiver');

    // Organizer deletion wipes draw + participants immediately and invalidates links
    const delRes = await postApi('/api/organizer/delete', { token: created.organizerToken }, env);
    expect(delRes.status).toBe(200);

    const afterDelPreview = await postApi(
      '/api/reveal/preview',
      { token: firstParticipant.token },
      env
    );
    expect(afterDelPreview.status).toBe(404);

    const remainingParticipants = await db
      .prepare('SELECT COUNT(*) AS cnt FROM participants WHERE draw_id = ?')
      .bind(created.drawId)
      .first<{ cnt: number }>();
    expect(remainingParticipants?.cnt).toBe(0);
  });

  it('prevents duplicate creation under concurrent identical Idempotency-Key requests', async () => {
    const env = makeEnv();
    const sharedIdemKey = 'idem-concurrent-race-key-0001';
    const beforeDraws =
      (await db.prepare('SELECT COUNT(*) AS cnt FROM draws').first<{ cnt: number }>())?.cnt ?? 0;

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        postApi('/api/draws', { names: ['Lucas', 'Marina', 'Nina', 'Otávio'] }, env, {
          'Idempotency-Key': sharedIdemKey,
        })
      )
    );

    const payloads = (await Promise.all(responses.map((r) => r.json()))) as CreateDrawResponse[];
    for (const res of responses) {
      expect(res.status).toBe(201);
    }

    // All concurrent callers receive the exact same drawId and tokens
    const first = payloads[0]!;
    for (const p of payloads) {
      expect(p.drawId).toBe(first.drawId);
      expect(p.organizerToken).toBe(first.organizerToken);
      expect(p.participants).toEqual(first.participants);
    }

    const afterDraws =
      (await db.prepare('SELECT COUNT(*) AS cnt FROM draws').first<{ cnt: number }>())?.cnt ?? 0;
    expect(afterDraws - beforeDraws).toBe(1);
  });

  it('handles 100 participants atomically within D1 100-bound-parameter limit', async () => {
    const env = makeEnv();
    const names100 = Array.from({ length: 100 }, (_, i) => `Convidado ${i + 1}`);

    const start = performance.now();
    const res = await postApi('/api/draws', { names: names100, ttlDays: 15 }, env, {
      'Idempotency-Key': 'idem-100-participants-0001',
    });
    const elapsedMs = performance.now() - start;

    expect(res.status).toBe(201);
    const data = (await res.json()) as CreateDrawResponse;
    expect(data.participants).toHaveLength(100);
    expect(data.participants[0]!.name).toBe('Convidado 1');
    expect(data.participants[99]!.name).toBe('Convidado 100');
    expect(elapsedMs).toBeLessThan(5000);
  });

  it('enforces expiration (410 Gone), scheduled Cron cleanup, and idempotency vault scrubbing', async () => {
    const env = makeEnv();
    const pastEpoch = Math.floor(Date.now() / 1000) - 20 * 86_400; // 20 days ago

    // Create 2 draws that are already expired (15-day TTL created 20 days ago)
    const exp1 = await createDrawAtomic(
      env,
      {
        names: ['Expirado A', 'Expirado B'],
        removedDuplicatesCount: 0,
        eventTitle: null,
        ttlDays: 15,
        idempotencyKey: 'idem-expired-draw-000001',
      },
      pastEpoch
    );
    const exp2 = await createDrawAtomic(
      env,
      {
        names: ['Expirado C', 'Expirado D'],
        removedDuplicatesCount: 0,
        eventTitle: null,
        ttlDays: 15,
        idempotencyKey: 'idem-expired-draw-000002',
      },
      pastEpoch
    );
    // Create 1 active draw older than 1 hour so its idempotency vault gets scrubbed
    const activeOld = await createDrawAtomic(
      env,
      {
        names: ['Ativo A', 'Ativo B'],
        removedDuplicatesCount: 0,
        eventTitle: null,
        ttlDays: 30,
        idempotencyKey: 'idem-active-scrub-000003',
      },
      Math.floor(Date.now() / 1000) - 7_200
    );

    expect(exp1.ok && exp2.ok && activeOld.ok).toBe(true);
    if (!exp1.ok || !exp2.ok || !activeOld.ok) return;

    // Accessing exp1 returns 410 Gone and lazily deletes it
    const goneRes = await postApi(
      '/api/reveal/preview',
      { token: exp1.data.participants[0]!.token },
      env
    );
    expect(goneRes.status).toBe(410);

    // Cron cleanup removes exp2 and scrubs activeOld's idempotency vault
    const cleaned = await cleanupExpiredDraws(db);
    expect(cleaned.deletedDraws).toBeGreaterThanOrEqual(1);
    expect(cleaned.scrubbedIdempotencyRows).toBeGreaterThanOrEqual(1);

    const exp2Row = await db
      .prepare('SELECT id FROM draws WHERE id = ?')
      .bind(exp2.data.drawId)
      .first();
    expect(exp2Row).toBeNull();

    const activeRow = await db
      .prepare('SELECT idempotency_organizer_token_enc FROM draws WHERE id = ?')
      .bind(activeOld.data.drawId)
      .first<{ idempotency_organizer_token_enc: string | null }>();
    expect(activeRow?.idempotency_organizer_token_enc).toBeNull();

    // Active draw recovery still works normally after idempotency vault scrub
    const activeRecover = await postApi(
      '/api/organizer/recover',
      { token: activeOld.data.organizerToken },
      env
    );
    expect(activeRecover.status).toBe(200);
  });

  it('enforces Rate Limiting Binding and same-origin protection', async () => {
    const strictEnv = makeEnv({
      DRAW_CREATE_LIMITER: createMemoryLimiter(2),
    });

    const r1 = await postApi('/api/draws', { names: ['A', 'B'] }, strictEnv);
    const r2 = await postApi('/api/draws', { names: ['C', 'D'] }, strictEnv);
    const r3 = await postApi('/api/draws', { names: ['E', 'F'] }, strictEnv);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(429);
    expect(r3.headers.get('Retry-After')).toBe('60');

    // Cross-origin POST must be rejected with 403
    const crossOriginReq = new Request('https://amigo-secreto-festivo.workers.dev/api/draws', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ names: ['A', 'B'] }),
    });
    const crossRes = await handleApiRequest(crossOriginReq, strictEnv);
    expect(crossRes.status).toBe(403);
  });

  it('verifies EXPLAIN QUERY PLAN uses indexes (zero full table scans) and measures real D1 quotas', async () => {
    const queries: { name: string; sql: string; params: (string | number)[] }[] = [
      {
        name: 'lookup_by_organizer_token_hash',
        sql: 'SELECT id, event_title_enc, expires_at FROM draws WHERE organizer_token_hash = ?',
        params: ['dummy'],
      },
      {
        name: 'lookup_by_idempotency_key_hash',
        sql: 'SELECT id FROM draws WHERE idempotency_key_hash = ?',
        params: ['dummy'],
      },
      {
        name: 'list_participants_in_display_order',
        sql: 'SELECT display_order, token_enc, giver_name_enc FROM participants WHERE draw_id = ? ORDER BY display_order ASC',
        params: ['dummy'],
      },
      {
        name: 'reveal_join_by_token_hash',
        sql: 'SELECT p.id, p.draw_id, d.expires_at FROM participants p INNER JOIN draws d ON d.id = p.draw_id WHERE p.token_hash = ?',
        params: ['dummy'],
      },
      {
        name: 'cron_expired_draws_lookup',
        sql: 'SELECT id FROM draws WHERE expires_at <= ? LIMIT 50',
        params: [1],
      },
      {
        name: 'cron_idempotency_scrub',
        sql: 'UPDATE draws SET idempotency_organizer_token_enc = NULL WHERE idempotency_organizer_token_enc IS NOT NULL AND created_at <= ?',
        params: [1],
      },
    ];

    for (const q of queries) {
      const plan = await db
        .prepare(`EXPLAIN QUERY PLAN ${q.sql}`)
        .bind(...q.params)
        .all<{ detail: string }>();
      const details = plan.results.map((r) => r.detail).join(' | ');
      expect(details, `Query "${q.name}" should not full-scan: ${details}`).not.toMatch(
        /\bSCAN\b/i
      );
      expect(details, `Query "${q.name}" should avoid TEMP B-TREE: ${details}`).not.toMatch(
        /USE TEMP B-TREE/i
      );
    }

    // Measure actual D1 meta rows_read / rows_written on indexed lookup
    const probe = await db
      .prepare('SELECT id FROM draws WHERE organizer_token_hash = ?')
      .bind('non-existent')
      .all();
    expect(probe.meta.rows_read ?? 0).toBeLessThanOrEqual(2);

    // Confirm daily_metrics contains zero PII columns
    const metricsInfo = await db.prepare('PRAGMA table_info(daily_metrics)').all<{ name: string }>();
    expect(metricsInfo.results.map((c) => c.name)).toEqual([
      'metric_date',
      'draws_created',
      'participants_total',
      'reveals_count',
      'recoveries_count',
      'deletes_count',
    ]);
  });

  it('measures real D1 rows_read, rows_written, subrequests, and duration across core operations', async () => {
    interface OpCounter {
      subrequests: number;
      rowsRead: number;
      rowsWritten: number;
      dbDurationMs: number;
    }

    function createInstrumentedDb(base: D1Database): { db: D1Database; stats: OpCounter; reset: () => void } {
      const stats: OpCounter = { subrequests: 0, rowsRead: 0, rowsWritten: 0, dbDurationMs: 0 };
      const recordMeta = (meta?: { rows_read?: number; rows_written?: number; duration?: number }) => {
        if (!meta) return;
        stats.rowsRead += meta.rows_read ?? 0;
        stats.rowsWritten += meta.rows_written ?? 0;
        stats.dbDurationMs += meta.duration ?? 0;
      };

      const wrapStmt = (stmt: D1PreparedStatement): D1PreparedStatement =>
        new Proxy(stmt, {
          get(target, prop, receiver) {
            if (prop === 'bind') {
              return (...args: unknown[]) => wrapStmt(target.bind(...args));
            }
            if (prop === 'run' || prop === 'all') {
              return async (...args: unknown[]) => {
                stats.subrequests += 1;
                const res = await (target[prop] as (...a: unknown[]) => Promise<D1Result>)(...args);
                recordMeta(res.meta);
                return res;
              };
            }
            if (prop === 'first') {
              return async (...args: unknown[]) => {
                stats.subrequests += 1;
                const res = await target.all();
                recordMeta(res.meta);
                const firstRow = res.results[0] as Record<string, unknown> | undefined;
                if (!firstRow) return null;
                if (typeof args[0] === 'string') return firstRow[args[0]] ?? null;
                return firstRow;
              };
            }
            return Reflect.get(target, prop, receiver);
          },
        });

      const instrumented = new Proxy(base, {
        get(target, prop, receiver) {
          if (prop === 'prepare') {
            return (query: string) => wrapStmt(target.prepare(query));
          }
          if (prop === 'batch') {
            return async (stmts: D1PreparedStatement[]) => {
              stats.subrequests += 1;
              const results = await target.batch(stmts);
              for (const r of results) recordMeta(r.meta);
              return results;
            };
          }
          return Reflect.get(target, prop, receiver);
        },
      });

      return {
        db: instrumented,
        stats,
        reset: () => {
          stats.subrequests = 0;
          stats.rowsRead = 0;
          stats.rowsWritten = 0;
          stats.dbDurationMs = 0;
        },
      };
    }

    const inst = createInstrumentedDb(db);
    const env = makeEnv({ DB: inst.db });

    // 1. Create 10-participant draw
    inst.reset();
    const names10 = Array.from({ length: 10 }, (_, i) => `Membro ${i + 1}`);
    const t0 = performance.now();
    const res10 = await postApi('/api/draws', { names: names10, eventTitle: 'Família' }, env, {
      'Idempotency-Key': 'idem-quota-bench-10-0001',
    });
    const create10Ms = Number((performance.now() - t0).toFixed(2));
    expect(res10.status).toBe(201);
    const draw10 = (await res10.json()) as CreateDrawResponse;
    const create10Stats = { ...inst.stats, wallMs: create10Ms };
    expect(create10Stats.subrequests).toBeLessThanOrEqual(3);

    // 2. Preview 1 participant
    inst.reset();
    const prevRes = await postApi('/api/reveal/preview', { token: draw10.participants[0]!.token }, env);
    expect(prevRes.status).toBe(200);
    const previewStats = { ...inst.stats };
    expect(previewStats.subrequests).toBe(1);
    expect(previewStats.rowsWritten).toBe(0);

    // 3. Reveal 1 participant (first time vs repeat)
    inst.reset();
    const rev1 = await postApi('/api/reveal', { token: draw10.participants[0]!.token }, env);
    expect(rev1.status).toBe(200);
    const revealFirstStats = { ...inst.stats };
    expect(revealFirstStats.subrequests).toBe(2);

    inst.reset();
    const rev2 = await postApi('/api/reveal', { token: draw10.participants[0]!.token }, env);
    expect(rev2.status).toBe(200);
    const revealRepeatStats = { ...inst.stats };
    expect(revealRepeatStats.rowsWritten).toBe(0);

    // 4. Recover 10-participant draw
    inst.reset();
    const recRes = await postApi('/api/organizer/recover', { token: draw10.organizerToken }, env);
    expect(recRes.status).toBe(200);
    const recover10Stats = { ...inst.stats };
    expect(recover10Stats.subrequests).toBe(3);

    // 5. Delete 10-participant draw
    inst.reset();
    const delRes = await postApi('/api/organizer/delete', { token: draw10.organizerToken }, env);
    expect(delRes.status).toBe(200);
    const delete10Stats = { ...inst.stats };
    expect(delete10Stats.subrequests).toBe(2);

    // 6. Create 100-participant draw (max limit)
    inst.reset();
    const names100 = Array.from({ length: 100 }, (_, i) => `Pessoa ${i + 1}`);
    const t100 = performance.now();
    const res100 = await postApi('/api/draws', { names: names100 }, env, {
      'Idempotency-Key': 'idem-quota-bench-100-001',
    });
    const create100Ms = Number((performance.now() - t100).toFixed(2));
    expect(res100.status).toBe(201);
    const create100Stats = { ...inst.stats, wallMs: create100Ms };
    expect(create100Stats.subrequests).toBeLessThanOrEqual(3);

    console.log(
      'D1_QUOTA_BENCHMARK:',
      JSON.stringify({
        create10: create10Stats,
        preview1: previewStats,
        revealFirst: revealFirstStats,
        revealRepeat: revealRepeatStats,
        recover10: recover10Stats,
        delete10: delete10Stats,
        create100: create100Stats,
      })
    );
  });
});
