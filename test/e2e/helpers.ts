// Must be imported FIRST by every e2e spec: forces a *_test database and a test secret.
const testUrl = process.env.DATABASE_URL_TEST ?? 'postgres://portage:portage@127.0.0.1:5433/portage_test';
if (!/\/[^/]+_test(\?|$)/.test(testUrl)) {
  throw new Error('DATABASE_URL_TEST must point at a database whose name ends with _test');
}
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl;
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-1234567890';
process.env.UPLOADS_DIR = 'test-uploads';

import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Pool } from 'pg';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { loadEnv } from '../../src/config/env';
import { migrate } from '../../src/database/migrator';
import { AccountsService } from '../../src/accounts/accounts.service';

export const DEFAULT_CHILD_PASSWORD = '123@portage';

export async function createApp(): Promise<INestApplication> {
  await migrate({ databaseUrl: testUrl, log: () => undefined });
  const pool = new Pool({ connectionString: testUrl });
  // TRUNCATE is allowed: the append-only trigger on audit_logs is row-level (UPDATE/DELETE only).
  await pool.query('TRUNCATE audit_logs, user_sessions, user_contacts, children, users, centers CASCADE');
  await pool.end();
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = mod.createNestApplication();
  configureApp(app, loadEnv());
  await app.init();
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

/** Creates the platform owner directly (the seeder is off in tests) and returns a token. */
export async function ownerToken(app: INestApplication): Promise<string> {
  const accounts = app.get(AccountsService);
  const pool = new Pool({ connectionString: testUrl });
  const exists = await pool.query("SELECT 1 FROM users WHERE username = 'owner'");
  if (!exists.rowCount) {
    const { uuidv7 } = await import('../../src/common/text/ids');
    await pool.query(
      `INSERT INTO users (id, role, username, display_name, password_hash, is_hidden)
       VALUES ($1, 'platform_owner', 'owner', 'Owner', $2, true)`,
      [uuidv7(), await accounts.hashPassword('Owner@12345')],
    );
  }
  await pool.end();
  return login(app, 'owner', 'Owner@12345');
}

export async function login(app: INestApplication, identifier: string, password: string, deviceId = 'test-device-0001'): Promise<string> {
  const res = await api(app).post('/api/auth/login').send({ identifier, password, deviceId, platform: 'web' });
  if (res.status !== 200) throw new Error(`login ${identifier} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
