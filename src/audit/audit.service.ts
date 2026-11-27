import { Injectable, Logger } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { uuidv7 } from '../common/text/ids';

export interface AuditEntry {
  centerId?: string | null;
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
  ip?: string | null;
}

/**
 * Append-only audit log (a trigger blocks UPDATE/DELETE on audit_logs).
 * Never put passwords, tokens or full personal data in `meta`.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly db: DbService) {}

  async log(entry: AuditEntry, db?: Queryable): Promise<void> {
    try {
      await this.db.exec(
        `INSERT INTO audit_logs (id, center_id, actor_id, action, entity, entity_id, meta, ip)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          uuidv7(),
          entry.centerId ?? null,
          entry.actorId ?? null,
          entry.action,
          entry.entity,
          entry.entityId ?? null,
          JSON.stringify(entry.meta ?? {}),
          entry.ip ?? null,
        ],
        db,
      );
    } catch (err) {
      // Inside a transaction the error must surface; outside, a failed audit write must not break the request.
      if (db) throw err;
      this.logger.error(`Audit write failed for ${entry.action}: ${(err as Error).message}`);
    }
  }
}
