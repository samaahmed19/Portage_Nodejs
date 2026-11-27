import { Injectable } from '@nestjs/common';
import { DbService } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { SessionsService } from '../accounts/sessions.service';
import { AuditService } from '../audit/audit.service';
import { AppError, badRequest, conflict, notFound } from '../common/errors/app-error';
import { AuthUser, Role } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { generatePassword } from '../common/text/username';
import {
  CreateCenterDto, ListAccountsQuery, MoveAccountDto, PlatformResetPasswordDto, SetStatusDto, UpdateCenterDto,
} from './platform.dto';

/** Platform owner console: centers, every account on the platform, hidden backup admins. */
@Injectable()
export class PlatformService {
  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async listCenters() {
    const rows = await this.db.many<{
      id: string; name: string; code: string; status: string; phone: string | null; address: string | null; created_at: Date;
      staff_count: number; children_count: number; main_admin: string | null;
    }>(
      `SELECT c.id, c.name, c.code, c.status, c.phone, c.address, c.created_at,
              (SELECT count(*)::int FROM users u WHERE u.center_id = c.id AND u.role IN ('center_admin','specialist')
                  AND NOT u.is_hidden AND u.deleted_at IS NULL) AS staff_count,
              (SELECT count(*)::int FROM users u WHERE u.center_id = c.id AND u.role = 'child' AND u.deleted_at IS NULL) AS children_count,
              (SELECT u.username FROM users u WHERE u.center_id = c.id AND u.is_main_admin AND u.deleted_at IS NULL) AS main_admin
         FROM centers c WHERE c.deleted_at IS NULL ORDER BY c.created_at DESC`,
    );
    return rows.map((r) => ({
      id: r.id, name: r.name, code: r.code, status: r.status, phone: r.phone, address: r.address, createdAt: r.created_at,
      staffCount: r.staff_count, childrenCount: r.children_count, mainAdminUsername: r.main_admin,
    }));
  }

  /**
   * Creates a center in one transaction: the center, its main admin, and a hidden backup admin
   * (sys-<code>) whose random password is returned ONCE and never again.
   */
  async createCenter(actor: AuthUser, dto: CreateCenterDto, ip?: string) {
    const out = await this.db.tx(async (tx) => {
      const exists = await this.db.one('SELECT 1 FROM centers WHERE code = $1', [dto.code], tx);
      if (exists) throw conflict({ code: 'taken' });
      const centerId = uuidv7();
      await this.db.exec(
        'INSERT INTO centers (id, name, code, phone, address, created_by) VALUES ($1, $2, $3, $4, $5, $6)',
        [centerId, dto.name.trim(), dto.code, dto.phone?.trim() || null, dto.address?.trim() || null, actor.id],
        tx,
      );

      const adminUsername = await this.accounts.assertUsernameFree(dto.adminUsername ?? `admin-${dto.code}`, tx);
      const adminPassword = dto.adminPassword ?? generatePassword();
      if (dto.adminPassword) this.accounts.assertStrongPassword(dto.adminPassword);
      const adminId = await this.accounts.createUser(
        { centerId, role: 'center_admin', username: adminUsername, displayName: dto.adminName, password: adminPassword,
          isAdmin: true, isMainAdmin: true, createdBy: actor.id },
        tx,
      );

      const backupUsername = await this.accounts.assertUsernameFree(`sys-${dto.code}`, tx);
      const backupPassword = generatePassword(14);
      const backupId = await this.accounts.createUser(
        { centerId, role: 'center_admin', username: backupUsername, displayName: 'System', password: backupPassword,
          isAdmin: true, isHidden: true, createdBy: actor.id },
        tx,
      );

      await this.audit.log({ centerId, actorId: actor.id, action: 'center.created', entity: 'center', entityId: centerId,
        meta: { adminId, backupId }, ip }, tx);
      return { centerId, adminUsername, adminPassword, backupUsername, backupPassword };
    });

    const center = (await this.listCenters()).find((c) => c.id === out.centerId)!;
    return {
      center,
      mainAdmin: { username: out.adminUsername, password: out.adminPassword },
      backupAdmin: { username: out.backupUsername, password: out.backupPassword, shownOnce: true },
    };
  }

  async updateCenter(actor: AuthUser, id: string, dto: UpdateCenterDto, ip?: string) {
    const n = await this.db.exec(
      `UPDATE centers SET name = COALESCE($2, name), status = COALESCE($3, status),
              phone = COALESCE($4, phone), address = COALESCE($5, address), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL`,
      [id, dto.name?.trim() || null, dto.status ?? null, dto.phone ?? null, dto.address ?? null],
    );
    if (!n) throw notFound('Center');
    await this.audit.log({ centerId: id, actorId: actor.id, action: 'center.updated', entity: 'center', entityId: id, meta: { ...dto }, ip });
    return (await this.listCenters()).find((c) => c.id === id);
  }

  /** New random password for the hidden backup admin, shown once. */
  async resetBackupAdmin(actor: AuthUser, centerId: string, ip?: string) {
    const r = await this.db.one<{ id: string; username: string }>(
      `SELECT id, username FROM users WHERE center_id = $1 AND is_hidden AND role = 'center_admin' AND deleted_at IS NULL`,
      [centerId],
    );
    if (!r) throw notFound('Backup admin');
    const password = generatePassword(14);
    await this.db.tx(async (tx) => {
      await this.accounts.setPassword(r.id, password, { usesDefault: false }, tx);
      await this.audit.log({ centerId, actorId: actor.id, action: 'center.backup_admin_reset', entity: 'user', entityId: r.id, ip }, tx);
    });
    return { username: r.username, password, shownOnce: true };
  }

  async listAccounts(q: ListAccountsQuery) {
    const params: unknown[] = [];
    const where = ['u.deleted_at IS NULL'];
    if (q.centerId) { params.push(q.centerId); where.push(`u.center_id = $${params.length}`); }
    if (q.role) { params.push(q.role); where.push(`u.role = $${params.length}`); }
    if (q.q?.trim()) {
      params.push(`%${q.q.trim().toLowerCase().replace(/[\\%_]/g, (m) => '\\' + m)}%`);
      where.push(`(u.username LIKE $${params.length} OR lower(u.display_name) LIKE $${params.length})`);
    }
    const rows = await this.db.many<{
      id: string; username: string; display_name: string; role: Role; is_admin: boolean; is_main_admin: boolean;
      is_hidden: boolean; status: string; center_id: string | null; center_name: string | null; last_login_at: Date | null;
    }>(
      `SELECT u.id, u.username, u.display_name, u.role, u.is_admin, u.is_main_admin, u.is_hidden, u.status,
              u.center_id, c.name AS center_name, u.last_login_at
         FROM users u LEFT JOIN centers c ON c.id = u.center_id
        WHERE ${where.join(' AND ')}
        ORDER BY u.created_at DESC LIMIT 500`,
      params,
    );
    return rows.map((r) => ({
      id: r.id, username: r.username, displayName: r.display_name, role: r.role, isAdmin: r.is_admin,
      isMainAdmin: r.is_main_admin, isHidden: r.is_hidden, status: r.status,
      center: r.center_id ? { id: r.center_id, name: r.center_name } : null, lastLoginAt: r.last_login_at,
    }));
  }

  /**
   * Moves an account to another center. A child moves together with a specialist of the target
   * center; a specialist can move only when no children are assigned to them.
   */
  async moveAccount(actor: AuthUser, id: string, dto: MoveAccountDto, ip?: string) {
    await this.db.tx(async (tx) => {
      const u = await this.db.one<{ role: Role; center_id: string | null; is_main_admin: boolean }>(
        'SELECT role, center_id, is_main_admin FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [id],
        tx,
      );
      if (!u || u.role === 'platform_owner') throw notFound('Account');
      if (u.is_main_admin) throw new AppError(403, 'MAIN_ADMIN_PROTECTED', 'The main admin cannot be moved');
      const center = await this.db.one('SELECT 1 FROM centers WHERE id = $1 AND deleted_at IS NULL', [dto.centerId], tx);
      if (!center) throw notFound('Center');

      if (u.role === 'child') {
        if (!dto.specialistId) throw badRequest('INVALID_SPECIALIST', 'Choose a specialist', { specialistId: 'required' });
        const sp = await this.db.one(
          `SELECT 1 FROM users WHERE id = $1 AND center_id = $2 AND role IN ('specialist','center_admin') AND NOT is_hidden
             AND status = 'active' AND deleted_at IS NULL`,
          [dto.specialistId, dto.centerId],
          tx,
        );
        if (!sp) throw badRequest('INVALID_SPECIALIST', 'Choose a specialist from the target center', { specialistId: 'invalid' });
        // Tenant-scoped composite keys: detach the child row, move the account, re-attach.
        const child = await this.db.one<Record<string, unknown>>(
          `SELECT full_name, name_en, birth_date::text AS birth_date, age_months_at_entry, gender, guardian_name,
                  guardian_relation, address, notes, profile_completed_at, created_at
             FROM children WHERE user_id = $1`,
          [id],
          tx,
        );
        await this.db.exec('DELETE FROM children WHERE user_id = $1', [id], tx);
        await this.db.exec('UPDATE users SET center_id = $2, updated_at = now() WHERE id = $1', [id, dto.centerId], tx);
        await this.db.exec(
          `INSERT INTO children (user_id, center_id, specialist_id, full_name, name_en, birth_date, age_months_at_entry, gender,
                                 guardian_name, guardian_relation, address, notes, profile_completed_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [id, dto.centerId, dto.specialistId, child!.full_name, child!.name_en, child!.birth_date ?? null, child!.age_months_at_entry,
            child!.gender, child!.guardian_name, child!.guardian_relation, child!.address, child!.notes,
            child!.profile_completed_at, child!.created_at],
          tx,
        );
      } else {
        const busy = await this.db.one('SELECT 1 FROM children WHERE specialist_id = $1 LIMIT 1', [id], tx);
        if (busy) throw new AppError(409, 'SPECIALIST_HAS_CHILDREN', 'Move this specialist\'s children first');
        await this.db.exec('UPDATE users SET center_id = $2, is_admin = (role = \'center_admin\'), updated_at = now() WHERE id = $1',
          [id, dto.centerId], tx);
      }
      await this.db.exec('UPDATE user_contacts SET center_id = $2 WHERE user_id = $1', [id, dto.centerId], tx);
      await this.sessions.revokeAll(id, 'moved_center', undefined, tx);
      await this.audit.log({ centerId: dto.centerId, actorId: actor.id, action: 'account.moved', entity: 'user', entityId: id,
        meta: { from: u.center_id, to: dto.centerId, specialistId: dto.specialistId ?? null }, ip }, tx);
    });
    return { ok: true };
  }

  async setStatus(actor: AuthUser, id: string, dto: SetStatusDto, ip?: string) {
    if (id === actor.id) throw new AppError(400, 'CANNOT_REMOVE_SELF', 'You cannot disable your own account');
    const n = await this.db.exec('UPDATE users SET status = $2, updated_at = now() WHERE id = $1 AND deleted_at IS NULL', [id, dto.status]);
    if (!n) throw notFound('Account');
    if (dto.status === 'disabled') await this.sessions.revokeAll(id, 'disabled');
    await this.audit.log({ actorId: actor.id, action: `account.${dto.status}`, entity: 'user', entityId: id, ip });
    return { ok: true };
  }

  async resetPassword(actor: AuthUser, id: string, dto: PlatformResetPasswordDto, ip?: string) {
    const u = await this.db.one<{ username: string; role: Role; center_id: string | null }>(
      'SELECT username, role, center_id FROM users WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    if (!u) throw notFound('Account');
    const password = dto.newPassword ?? (u.role === 'child' ? this.accounts.childDefaultPassword : generatePassword());
    if (dto.newPassword) this.accounts.assertStrongPassword(dto.newPassword);
    await this.db.tx(async (tx) => {
      await this.accounts.setPassword(id, password, { usesDefault: password === this.accounts.childDefaultPassword }, tx);
      await this.audit.log({ centerId: u.center_id, actorId: actor.id, action: 'account.password_reset', entity: 'user', entityId: id, ip }, tx);
    });
    return { credentials: { username: u.username, password } };
  }
}
