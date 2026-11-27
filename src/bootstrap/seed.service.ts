import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { uuidv7 } from '../common/text/ids';
import { normalizeUsername } from '../common/text/username';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CatalogService } from '../catalog/catalog.service';
import { ShowcaseService } from './showcase.service';
import { readTable } from '../catalog/file-readers';
import { rowsFromTable } from '../common/portage/catalog-rules';

/**
 * Startup seeding:
 *  - the hidden platform owner, from PLATFORM_OWNER_USERNAME / PLATFORM_OWNER_PASSWORD (only if no owner exists);
 *  - with SEED_DEMO=true (never in production): a demo center with an admin, a specialist and a child.
 * Credentials are printed to the server console only, never written to the repository.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Seed');

  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly catalog: CatalogService,
    private readonly showcase: ShowcaseService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.env.nodeEnv === 'test') return;
    await this.ensurePlatformOwner();
    if (this.env.seedDemo && this.env.nodeEnv !== 'production') await this.seedDemo();
    await this.seedCatalog();
    if (this.env.guestEnabled) await this.showcase.ensure().catch((e: Error) => this.logger.warn(`Showcase not ready: ${e.message}`));
  }

  /**
   * First start: when the activity catalog is empty and CATALOG_SEED_FILE exists (default
   * seed-private/portage_activities.csv, never committed), import it. Rows with errors are skipped and listed.
   */
  private async seedCatalog(): Promise<void> {
    if (!(await this.catalog.isEmpty())) return;
    const path = resolve(this.env.catalogSeedFile);
    if (!existsSync(path)) {
      this.logger.warn(`Activity catalog is empty. Put the activities file at ${path} and restart, or import it from the app (Activities).`);
      return;
    }
    const { table } = await readTable(readFileSync(path));
    const { rows, headerErrors } = rowsFromTable(table);
    if (headerErrors.length) {
      this.logger.error(`Activities file not imported (${headerErrors.join(', ')})`);
      return;
    }
    const good = rows.filter((r) => !r.errors.length);
    const bad = rows.filter((r) => r.errors.length);
    const res = await this.catalog.commit(null, {
      mode: 'replace',
      rows: good.map((r) => ({
        domainId: r.domainId!, itemNo: r.itemNo!, ageLabel: r.ageLabel ?? undefined, ageFromMonths: r.ageFromMonths!,
        ageToMonths: r.ageToMonths!, textAr: r.textAr, textEn: r.textEn ?? undefined, notes: r.notes ?? undefined,
      })),
    });
    this.logger.log(`Activity catalog imported from file: ${res.inserted} activities.`);
    if (bad.length) this.logger.warn(`Skipped lines: ${bad.map((r) => `${r.line} (${r.errors.join('/')})`).join(', ')}`);
  }

  private async ensurePlatformOwner(): Promise<void> {
    const existing = await this.db.one("SELECT 1 FROM users WHERE role = 'platform_owner' AND deleted_at IS NULL");
    if (existing) return;
    const { platformOwnerUsername: username, platformOwnerPassword: password } = this.env;
    if (!username || !password) {
      this.logger.warn('No platform owner yet: set PLATFORM_OWNER_USERNAME and PLATFORM_OWNER_PASSWORD, then restart.');
      return;
    }
    this.accounts.assertStrongPassword(password);
    await this.db.tx(async (tx) => {
      const u = await this.accounts.assertUsernameFree(normalizeUsername(username), tx);
      await this.accounts.createUser(
        { centerId: null, role: 'platform_owner', username: u, displayName: 'Platform owner', password, isHidden: true },
        tx,
      );
    });
    this.logger.log(`Platform owner "${username}" created (hidden account). Change the password after the first sign-in.`);
  }

  private async seedDemo(): Promise<void> {
    if (await this.db.one("SELECT 1 FROM centers WHERE code = 'demo'")) return;
    const centerId = uuidv7();
    const creds = await this.db.tx(async (tx) => {
      await this.db.exec("INSERT INTO centers (id, name, code) VALUES ($1, 'مركز تجريبي', 'demo')", [centerId], tx);
      await this.accounts.createUser(
        { centerId, role: 'center_admin', username: 'admin-demo', displayName: 'مدير المركز', password: 'Demo@12345', isMainAdmin: true },
        tx,
      );
      await this.accounts.createUser(
        { centerId, role: 'center_admin', username: 'sys-demo', displayName: 'System', password: 'Demo@backup1', isHidden: true },
        tx,
      );
      const specialistId = await this.accounts.createUser(
        { centerId, role: 'specialist', username: 'dr-demo', displayName: 'د. سارة', password: 'Demo@12345' },
        tx,
      );
      const childId = await this.accounts.createUser(
        { centerId, role: 'child', username: 'ahmeddemo', displayName: 'أحمد علي', password: this.accounts.childDefaultPassword,
          usesDefaultPassword: true },
        tx,
      );
      await this.db.exec(
        `INSERT INTO children (user_id, center_id, specialist_id, full_name, age_months_at_entry)
         VALUES ($1, $2, $3, 'أحمد علي', 42)`,
        [childId, centerId, specialistId],
        tx,
      );
      return ['admin-demo / Demo@12345', 'sys-demo / Demo@backup1 (hidden)', 'dr-demo / Demo@12345', `ahmeddemo / ${this.accounts.childDefaultPassword}`];
    });
    this.logger.warn(`Demo center seeded (development only):\n  ${creds.join('\n  ')}`);
  }
}
