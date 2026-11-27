import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow } from 'pg';
import { APP_ENV, AppEnv } from '../config/env';

/** Anything that can run a query: the pool or a transaction client. */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

/**
 * Thin wrapper over node-postgres. All SQL in the services is explicit and parameterised
 * ($1, $2, ...); nothing is ever concatenated from user input.
 */
@Injectable()
export class DbService implements OnModuleDestroy {
  private readonly logger = new Logger(DbService.name);
  readonly pool: Pool;

  constructor(@Inject(APP_ENV) env: AppEnv) {
    this.pool = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    this.pool.on('error', (err) => this.logger.error(`Idle client error: ${err.message}`));
  }

  async many<R extends QueryResultRow>(sql: string, params: unknown[] = [], db: Queryable = this.pool): Promise<R[]> {
    const res = await db.query<R>(sql, params);
    return res.rows;
  }

  async one<R extends QueryResultRow>(sql: string, params: unknown[] = [], db: Queryable = this.pool): Promise<R | null> {
    const res = await db.query<R>(sql, params);
    return res.rows[0] ?? null;
  }

  async exec(sql: string, params: unknown[] = [], db: Queryable = this.pool): Promise<number> {
    const res = await db.query(sql, params);
    return res.rowCount ?? 0;
  }

  /** Runs `work` in one transaction; rolls back on any error. */
  async tx<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
