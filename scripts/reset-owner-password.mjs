// DEV ONLY: set the platform owner's password back to PLATFORM_OWNER_PASSWORD from this machine's .env,
// clear its lock and failed attempts, and sign out its sessions.
//   node scripts/reset-owner-password.mjs
// Refuses NODE_ENV=production and any database that is not on this machine. Prints no password.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

const env = {};
for (const line of readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
  if (m) env[m[1]] = m[2];
}
if (env.NODE_ENV === 'production') throw new Error('Refusing: NODE_ENV=production');
const url = new URL(env.DATABASE_URL);
if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname)) throw new Error(`Refusing: database host ${url.hostname} is not local`);
const username = (env.PLATFORM_OWNER_USERNAME || '').trim().toLowerCase();
const password = env.PLATFORM_OWNER_PASSWORD || '';
if (!username || password.length < 8) throw new Error('PLATFORM_OWNER_USERNAME / PLATFORM_OWNER_PASSWORD missing in .env');

const db = new Client({ connectionString: env.DATABASE_URL });
await db.connect();
try {
  const owners = (await db.query("SELECT id, username FROM users WHERE role = 'platform_owner' AND deleted_at IS NULL")).rows;
  console.log(`platform owners in the database: ${owners.map((o) => o.username).join(', ') || '(none)'}`);
  const target = owners.find((o) => o.username === username) ?? (owners.length === 1 ? owners[0] : null);
  if (!target) throw new Error(`no platform owner named "${username}"; start the API once so it is created from .env`);
  const hash = await bcrypt.hash(password, 10);
  await db.query('BEGIN');
  await db.query(
    "UPDATE users SET password_hash = $2, failed_logins = 0, locked_until = NULL, status = 'active', sessions_valid_after = now(), updated_at = now() WHERE id = $1",
    [target.id, hash],
  );
  await db.query("UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'password_reset' WHERE user_id = $1 AND revoked_at IS NULL", [target.id]);
  await db.query('COMMIT');
  console.log(`password of "${target.username}" set from .env, lock cleared. Sign in with username "${target.username}".`);
} catch (e) {
  await db.query('ROLLBACK').catch(() => {});
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
