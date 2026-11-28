// Local development setup (Windows, Ubuntu, macOS). Node built-ins only.
//   node scripts/setup-local.mjs [path/to/portage_activities.csv]
// 1) Creates .env if it is missing: local Docker DB URLs, a random JWT secret, a random platform-owner
//    password (printed once here, never committed), demo data on. An existing .env is never changed.
// 2) Copies the licensed activities file into seed-private/ (git-ignored). Without an argument it looks
//    next to the repo folder, e.g. Downloads/portage_activities.csv.
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(root, '.env');

if (existsSync(envPath)) {
  // Older setups used host ports 5432 / 8080, which clash with other projects' containers.
  const before = readFileSync(envPath, 'utf8');
  const after = before
    .replace(/\r$/gm, '')
    .replace(/@127\.0\.0\.1:5432\/portage_(dev|test)/g, '@127.0.0.1:5433/portage_$1')
    .replace(/^CLIENT_URL=http:\/\/localhost:8080$/m, 'CLIENT_URL=http://localhost:8090');
  if (after !== before) {
    writeFileSync(envPath, after);
    console.log('.env updated to the new local ports (database 5433, app 8090).');
  } else {
    console.log('.env exists: left as it is.');
  }
} else {
  const ownerPassword = randomBytes(9).toString('base64url');
  const values = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgres://portage:portage@127.0.0.1:5433/portage_dev',
    DATABASE_URL_TEST: 'postgres://portage:portage@127.0.0.1:5433/portage_test',
    JWT_SECRET: randomBytes(48).toString('base64url'),
    CLIENT_URL: 'http://localhost:8090',
    PLATFORM_OWNER_USERNAME: 'owner',
    PLATFORM_OWNER_PASSWORD: ownerPassword,
    SEED_DEMO: 'true',
  };
  const lines = readFileSync(join(root, '.env.example'), 'utf8')
    .split(/\r?\n/)
    .map((line) => {
      const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
      return m && m[1] in values ? `${m[1]}=${values[m[1]]}` : line;
    });
  writeFileSync(envPath, lines.join('\n'));
  console.log('.env created.');
  console.log(`Platform owner (first start only): username "owner", password "${ownerPassword}". Change it after signing in.`);
}

const seedDir = join(root, 'seed-private');
const target = join(seedDir, 'portage_activities.csv');
const source = process.argv[2] ? resolve(process.argv[2]) : join(root, '..', 'portage_activities.csv');
if (existsSync(source)) {
  mkdirSync(seedDir, { recursive: true });
  copyFileSync(source, target);
  console.log(`Activities file copied to seed-private/ (from ${source}).`);
} else if (existsSync(target)) {
  console.log('Activities file already in seed-private/.');
} else {
  console.log(`Activities file not found at ${source}. Put portage_activities.csv in the Downloads folder and run this again,`);
  console.log('or import it later from the app (platform owner, Activities tab).');
}
