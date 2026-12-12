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
  /**
   * Phase 9: generative AI for the interactive language games. Off unless AI_PROVIDER is set:
   * "anthropic" (needs AI_API_KEY) or "fake" (fixed games for development and tests, refused in production).
   */
  ai: {
    provider: 'anthropic' | 'fake' | null;
    apiKey: string;
    model: string;
    apiVersion: string;
    baseUrl: string;
    /** Games one center may generate per day (cost guard). */
    dailyLimit: number;
    /** Activity guides the whole platform may generate per day (cost guard). */
    guidesDailyLimit: number;
    timeoutMs: number;
  };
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

  const aiRaw = (source.AI_PROVIDER ?? '').trim().toLowerCase();
  const aiProvider = aiRaw === 'anthropic' || aiRaw === 'fake' ? aiRaw : null;
  if (aiRaw && !aiProvider) errors.push('AI_PROVIDER must be "anthropic", "fake" or empty');
  if (aiProvider === 'fake' && nodeEnv === 'production') errors.push('AI_PROVIDER=fake is for development and tests only');
  if (aiProvider === 'anthropic' && !source.AI_API_KEY) errors.push('AI_API_KEY is required when AI_PROVIDER=anthropic');

  if (errors.length) {
    throw new Error(`Invalid environment:\n - ${errors.join('\n - ')}`);
  }

  return {
    nodeEnv,
    port: int(source.PORT, 5000),
    databaseUrl,
    jwtSecret,
    clientUrls: (source.CLIENT_URL ?? 'http://localhost:8090')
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
    ai: {
      provider: aiProvider,
      apiKey: source.AI_API_KEY ?? '',
      model: source.AI_MODEL || 'claude-sonnet-5-5',
      apiVersion: source.AI_API_VERSION || '2026-10-21',
      baseUrl: (source.AI_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, ''),
      dailyLimit: int(source.AI_DAILY_LIMIT, 40),
      guidesDailyLimit: int(source.AI_GUIDES_DAILY_LIMIT, 300),
      timeoutMs: int(source.AI_TIMEOUT_MS, 60_000),
    },
  };
}

export const APP_ENV = Symbol('APP_ENV');
