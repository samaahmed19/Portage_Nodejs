/**
 * Environment loading + validation. The API refuses to boot with a missing or weak secret.
 * Values come from the process environment only (the host injects them; locally use a
 * git-ignored .env file loaded by your shell or `node --env-file=.env`).
 */
export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  clientUrls: string[];
  trustProxy: number;
  childDefaultPassword: string;
  staffTokenHours: number;
  childTokenDays: number;
  maxDevicesPerUser: number;
  uploadsDir: string;
  platformOwnerUsername?: string;
  platformOwnerPassword?: string;
  seedDemo: boolean;
  /** Part 1 of the assessment covers activities whose age stage starts before this (36 = three years). */
  portageMaxMonths: number;
  /** Consecutive failures that stop an assessment domain. */
  assessmentStopAfter: number;
  /** "Explore as guest": a read-only session on a showcase center. */
  guestEnabled: boolean;
  /** First start only: activities file imported when the catalog is empty (kept out of git). */
  catalogSeedFile: string;
}

function bool(v: string | undefined, fallback = false): boolean {
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

function int(v: string | undefined, fallback: number): number {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const nodeEnv = (source.NODE_ENV ?? 'development') as AppEnv['nodeEnv'];
  const errors: string[] = [];

  const databaseUrl = source.DATABASE_URL ?? '';
  if (!databaseUrl) errors.push('DATABASE_URL is required');

  const jwtSecret = source.JWT_SECRET ?? '';
  if (jwtSecret.length < 32) errors.push('JWT_SECRET must be at least 32 characters');
  if (nodeEnv === 'production' && /change|example|secret|dev/i.test(jwtSecret)) {
    errors.push('JWT_SECRET looks like a placeholder; set a random value in production');
  }

  const seedDemo = bool(source.SEED_DEMO);
  if (nodeEnv === 'production' && seedDemo) errors.push('SEED_DEMO must be off in production');

  if (errors.length) {
    throw new Error(`Invalid environment:\n - ${errors.join('\n - ')}`);
  }

  return {
    nodeEnv,
    port: int(source.PORT, 5000),
    databaseUrl,
    jwtSecret,
    clientUrls: (source.CLIENT_URL ?? 'http://localhost:8080')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    trustProxy: int(source.TRUST_PROXY, 0),
    childDefaultPassword: source.CHILD_DEFAULT_PASSWORD || '123@portage',
    staffTokenHours: int(source.STAFF_TOKEN_HOURS, 12),
    childTokenDays: int(source.CHILD_TOKEN_DAYS, 90),
    maxDevicesPerUser: int(source.MAX_DEVICES_PER_USER, 5),
    uploadsDir: source.UPLOADS_DIR || 'uploads',
    platformOwnerUsername: source.PLATFORM_OWNER_USERNAME || undefined,
    platformOwnerPassword: source.PLATFORM_OWNER_PASSWORD || undefined,
    seedDemo,
    portageMaxMonths: int(source.PORTAGE_MAX_MONTHS, 36),
    assessmentStopAfter: int(source.ASSESSMENT_STOP_AFTER, 10),
    guestEnabled: bool(source.GUEST_ENABLED, true),
    catalogSeedFile: source.CATALOG_SEED_FILE || 'seed-private/portage_activities.csv',
  };
}

export const APP_ENV = Symbol('APP_ENV');
