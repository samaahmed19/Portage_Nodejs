import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { uuidv7 } from '../common/text/ids';
import { normalizeUsername } from '../common/text/username';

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
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.env.nodeEnv === 'test') return;
    await this.ensurePlatformOwner();
    if (this.env.seedDemo && this.env.nodeEnv !== 'production') await this.seedDemo();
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
