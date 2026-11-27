import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { SessionsService } from '../accounts/sessions.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, Role, isPlatform } from '../common/auth/auth-user';
import { generatePassword, randomLetters, usernameBase } from '../common/text/username';
import { CreateStaffDto, DeleteStaffDto, StaffResetPasswordDto } from './staff.dto';

interface StaffRow {
  id: string;
  center_id: string;
  role: Role;
  username: string;
  display_name: string;
  is_admin: boolean;
  is_main_admin: boolean;
  is_hidden: boolean;
  status: string;
  photo_version: number;
  has_photo: boolean;
  last_login_at: Date | null;
  created_at: Date;
  children_count: number;
}

/**
 * Center staff management, done by the center's admins (the main admin, specialists granted admin)
 * and by the platform owner. Hidden accounts (the backup admin) are invisible here.
 */
@Injectable()
export class StaffService {
  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
  ) {}

  private centerOf(actor: AuthUser, requested?: string): string {
    if (isPlatform(actor)) {
      if (!requested) throw badRequest('VALIDATION_FAILED', 'Choose a center', { centerId: 'required' });
      return requested;
    }
    return actor.centerId!;
  }

  private toView(r: StaffRow) {
    return {
      id: r.id,
      centerId: r.center_id,
      role: r.role,
      username: r.username,
      displayName: r.display_name,
      isAdmin: r.is_admin,
      isMainAdmin: r.is_main_admin,
      isHidden: r.is_hidden,
      status: r.status,
      hasPhoto: r.has_photo,
      photoVersion: r.photo_version,
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
      childrenCount: r.children_count,
    };
  }

  private readonly selectStaff = `
    SELECT u.id, u.center_id, u.role, u.username, u.display_name, u.is_admin, u.is_main_admin, u.is_hidden, u.status,
           u.photo_version, (u.photo_path IS NOT NULL) AS has_photo, u.last_login_at, u.created_at,
           (SELECT count(*)::int FROM children ch JOIN users cu ON cu.id = ch.user_id
             WHERE ch.specialist_id = u.id AND cu.deleted_at IS NULL) AS children_count
      FROM users u`;

  async list(actor: AuthUser, centerId?: string) {
    const center = this.centerOf(actor, centerId);
    const rows = await this.db.many<StaffRow>(
      `${this.selectStaff}
        WHERE u.center_id = $1 AND u.role IN ('center_admin', 'specialist') AND u.deleted_at IS NULL
          AND ($2 OR NOT u.is_hidden)
        ORDER BY u.is_main_admin DESC, u.is_admin DESC, u.display_name`,
      [center, isPlatform(actor)],
    );
    return rows.map((r) => this.toView(r));
  }

  /** Loads a staff member the actor may manage; 404 for other centers and hidden accounts. */
  private async load(actor: AuthUser, id: string, db: Queryable = this.db.pool): Promise<StaffRow> {
    const r = await this.db.one<StaffRow>(
      `${this.selectStaff} WHERE u.id = $1 AND u.role IN ('center_admin', 'specialist') AND u.deleted_at IS NULL`,
      [id],
      db,
    );
    if (!r) throw notFound('Staff member');
    if (!isPlatform(actor) && (r.center_id !== actor.centerId || r.is_hidden)) throw notFound('Staff member');
    return r;
  }

  async get(actor: AuthUser, id: string) {
    const r = await this.load(actor, id);
    return { ...this.toView(r), profile: await this.profile.view(id) };
  }

  async create(actor: AuthUser, dto: CreateStaffDto, ip?: string) {
    const centerId = this.centerOf(actor, dto.centerId);
    const result = await this.db.tx(async (tx) => {
      const center = await this.db.one<{ code: string }>('SELECT code FROM centers WHERE id = $1 AND deleted_at IS NULL', [centerId], tx);
      if (!center) throw notFound('Center');

      let username: string;
      if (dto.username) {
        username = await this.accounts.assertUsernameFree(dto.username, tx);
      } else {
        username = '';
        for (let i = 0; i < 25 && !username; i++) {
          const candidate = `dr-${usernameBase(dto.displayName)}${randomLetters(3)}`.slice(0, 40);
          if (!(await this.db.one('SELECT 1 FROM users WHERE username = $1', [candidate], tx))) username = candidate;
        }
        if (!username) throw new Error('Could not generate a unique username');
      }
      const password = dto.password ?? generatePassword();
      if (dto.password) this.accounts.assertStrongPassword(dto.password);

      const id = await this.accounts.createUser(
        { centerId, role: 'specialist', username, displayName: dto.displayName, password, isAdmin: !!dto.isAdmin, createdBy: actor.id },
        tx,
      );
      if (dto.phone) await this.accounts.addContact(id, centerId, { kind: 'phone', value: dto.phone, isPrimary: true }, tx);
      if (dto.email) await this.accounts.addContact(id, centerId, { kind: 'email', value: dto.email, isPrimary: true }, tx);
      const loginConflicts = await this.accounts.refreshLoginContacts(id, true, tx);
      await this.audit.log({ centerId, actorId: actor.id, action: 'staff.created', entity: 'user', entityId: id,
        meta: { isAdmin: !!dto.isAdmin }, ip }, tx);
      return { id, username, password, loginConflicts };
    });
    return {
      staff: this.toView(await this.load(actor, result.id)),
      credentials: { username: result.username, password: result.password },
      loginConflicts: result.loginConflicts,
    };
  }

  /** Soft-deletes a specialist; their children must move to another specialist in the same step. */
  async remove(actor: AuthUser, id: string, dto: DeleteStaffDto, ip?: string) {
    if (id === actor.id) throw new AppError(400, 'CANNOT_REMOVE_SELF', 'You cannot delete your own account');
    await this.db.tx(async (tx) => {
      const r = await this.load(actor, id, tx);
      if (r.is_main_admin && !isPlatform(actor)) throw new AppError(403, 'MAIN_ADMIN_PROTECTED', 'The main admin account cannot be deleted');
      if (r.children_count > 0) {
        if (!dto.reassignToId || dto.reassignToId === id) {
          throw new AppError(409, 'SPECIALIST_HAS_CHILDREN', 'Move this specialist\'s children to another specialist first', {
            reassignToId: 'required',
          });
        }
        const target = await this.db.one(
          `SELECT 1 FROM users WHERE id = $1 AND center_id = $2 AND role IN ('specialist', 'center_admin')
             AND NOT is_hidden AND status = 'active' AND deleted_at IS NULL`,
          [dto.reassignToId, r.center_id],
          tx,
        );
        if (!target) throw badRequest('INVALID_SPECIALIST', 'Choose a specialist from this center', { reassignToId: 'invalid' });
        await this.db.exec('UPDATE children SET specialist_id = $2, updated_at = now() WHERE specialist_id = $1', [id, dto.reassignToId], tx);
      }
      await this.db.exec(
        `UPDATE users SET deleted_at = now(), status = 'disabled', is_admin = (role = 'center_admin'), updated_at = now()
          WHERE id = $1`,
        [id],
        tx,
      );
      await this.db.exec('UPDATE user_contacts SET login_enabled = false WHERE user_id = $1', [id], tx);
      await this.sessions.revokeAll(id, 'account_deleted', undefined, tx);
      await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'staff.deleted', entity: 'user', entityId: id,
        meta: { movedChildren: r.children_count, reassignToId: dto.reassignToId ?? null }, ip }, tx);
    });
  }

  /** Grant or revoke center admin rights for a specialist. The main admin is never changed here. */
  async setAdmin(actor: AuthUser, id: string, isAdmin: boolean, ip?: string) {
    await this.db.tx(async (tx) => {
      const r = await this.load(actor, id, tx);
      if (r.is_main_admin || r.role !== 'specialist') {
        throw new AppError(403, 'MAIN_ADMIN_PROTECTED', 'Admin rights of this account cannot be changed');
      }
      await this.db.exec('UPDATE users SET is_admin = $2, updated_at = now() WHERE id = $1', [id, isAdmin], tx);
      await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: isAdmin ? 'staff.admin_granted' : 'staff.admin_revoked',
        entity: 'user', entityId: id, ip }, tx);
    });
    return this.toView(await this.load(actor, id));
  }

  async resetPassword(actor: AuthUser, id: string, dto: StaffResetPasswordDto, ip?: string) {
    const r = await this.load(actor, id);
    if (r.is_main_admin && !actor.isMainAdmin && !isPlatform(actor)) {
      throw new AppError(403, 'MAIN_ADMIN_PROTECTED', 'Only the main admin can reset this password');
    }
    const password = dto.newPassword ?? generatePassword();
    if (dto.newPassword) this.accounts.assertStrongPassword(dto.newPassword);
    await this.db.tx(async (tx) => {
      await this.accounts.setPassword(id, password, { usesDefault: false }, tx);
      await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'staff.password_reset', entity: 'user', entityId: id, ip }, tx);
    });
    return { credentials: { username: r.username, password } };
  }

  async listSessions(actor: AuthUser, id: string) {
    await this.load(actor, id);
    return this.sessions.listActive(id);
  }

  async revokeAllSessions(actor: AuthUser, id: string, ip?: string) {
    const r = await this.load(actor, id);
    const count = await this.sessions.revokeAll(id, 'signed_out_by_admin');
    await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'staff.sessions_revoked', entity: 'user', entityId: id, meta: { count }, ip });
    return { count };
  }
}
