import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

export interface MigrateOptions {
  databaseUrl: string;
  dir?: string;
  log?: (msg: string) => void;
  attempts?: number;
  delayMs?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** user@host:port/db of a connection string, never the password (safe to log). */
export function describeDatabaseUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${decodeURIComponent(u.username) || '?'}@${u.hostname}:${u.port || '5432'}${u.pathname}`;
  } catch {
    return '(unreadable DATABASE_URL)';
  }
}

// Wrong password / unknown user / missing database: waiting will not fix these.
const FATAL_PG_CODES = new Set(['28P01', '28000', '3D000']);

/**
 * Applies migrations/NNNN_name.sql in order, each in its own transaction, recording them in
 * schema_migrations. Waits for Postgres first (lesson from Ordira: booting before the DB
 * container is healthy crashed with EndOfStream). An advisory lock stops two instances
 * from migrating at once.
 */
export async function migrate(opts: MigrateOptions): Promise<string[]> {
  const log = opts.log ?? ((m: string) => console.log(m));
  const dir = opts.dir ?? join(process.cwd(), 'migrations');
  const attempts = opts.attempts ?? 30;
  const delayMs = opts.delayMs ?? 2000;
  const pool = new Pool({ connectionString: opts.databaseUrl, max: 1 });

  try {
    for (let i = 1; ; i++) {
      try {
        await pool.query('SELECT 1');
        break;
      } catch (err) {
        const code = (err as { code?: string }).code ?? '';
        if (FATAL_PG_CODES.has(code)) {
          throw new Error(
            `Database refused ${describeDatabaseUrl(opts.databaseUrl)}: ${(err as Error).message}. ` +
              'Check DATABASE_URL (a DATABASE_URL already set in the shell wins over the .env file).',
          );
        }
        if (i >= attempts) throw err;
        log(`Waiting for the database ${describeDatabaseUrl(opts.databaseUrl)} (${i}/${attempts}): ${(err as Error).message}`);
        await sleep(delayMs);
      }
    }

    const client = await pool.connect();
    const applied: string[] = [];
    try {
      await client.query('SELECT pg_advisory_lock(727274)');
      await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
        id text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
      const done = new Set((await client.query<{ id: string }>('SELECT id FROM schema_migrations')).rows.map((r) => r.id));
      const files = readdirSync(dir)
        .filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f))
        .sort();

      for (const file of files) {
        const id = file.replace(/\.sql$/, '');
        if (done.has(id)) continue;
        const sql = readFileSync(join(dir, file), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [id]);
          await client.query('COMMIT');
          applied.push(id);
          log(`Applied migration ${id}`);
        } catch (err) {
          await client.query('ROLLBACK');
          throw new Error(`Migration ${id} failed: ${(err as Error).message}`);
        }
      }
    } finally {
      await client.query('SELECT pg_advisory_unlock(727274)').catch(() => undefined);
      client.release();
    }
    return applied;
  } finally {
    await pool.end();
  }
}
