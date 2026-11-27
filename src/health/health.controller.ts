import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/auth/decorators';
import { DbService } from '../database/db.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: DbService) {}

  /** Liveness + database check, used by deploy scripts. No secrets or versions of dependencies. */
  @Public()
  @Get()
  async health() {
    let db: 'ok' | 'down' = 'ok';
    try {
      await this.db.one('SELECT 1 AS ok');
    } catch {
      db = 'down';
    }
    return { status: db === 'ok' ? 'ok' : 'degraded', db, time: new Date().toISOString() };
  }
}
