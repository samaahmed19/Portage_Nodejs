import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { SessionsService } from '../accounts/sessions.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { badRequest, forbidden, notFound } from '../common/errors/app-error';
import { AuthUser, canManageChild, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { stripArabicMarks } from '../common/text/transliterate';
import { toLatinDigits } from '../common/text/contacts';
import { AssignSpecialistDto, CreateChildDto, ListChildrenQuery, ResetPasswordDto } from './children.dto';

/** Arabic-insensitive search key (أ/إ/آ→ا, ة→ه, ى→ي, no tashkeel). */
function searchKey(s: string): string {
  return stripArabicMarks(toLatinDigits(s))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .trim();
}

@Injectable()
export class ChildrenService {
  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
  ) {}

  /** A specialist (or center_admin) who can follow children in `centerId`; 400 otherwise. */
  private async assertSpecialist(specialistId: string, centerId: string | null, db: Queryable): Promise<{ centerId: string }> {
    const r = await this.db.one<{ center_id: string }>(
      `SELECT center_id FROM users
        WHERE id = $1 AND role IN ('specialist', 'center_admin') AND NOT is_hidden AND status = 'active'
          AND deleted_at IS NULL AND ($2::uuid IS NULL OR center_id = $2)`,
      [specialistId, centerId],
      db,
    );
    if (!r) throw badRequest('INVALID_SPECIALIST', 'Choose a specialist from this center', { specialistId: 'invalid' });
    return { centerId: r.center_id };
  }

  async list(actor: AuthUser, q: ListChildrenQuery) {
    if (actor.role === 'child') throw forbidden();
    const params: unknown[] = [];
    const where: string[] = ['u.deleted_at IS NULL'];
    if (isPlatform(actor)) {
      if (q.centerId) { params.push(q.centerId); where.push(`ch.center_id = $${params.length}`); }
    } else {
      params.push(actor.centerId); where.push(`ch.center_id = $${params.length}`);
      // Plain specialists see only their own children; admins see the whole center.
      if (!isCenterAdmin(actor)) { params.push(actor.id); where.push(`ch.specialist_id = $${params.length}`); }
    }
    if (q.specialistId) { params.push(q.specialistId); where.push(`ch.specialist_id = $${params.length}`); }
    if (q.q?.trim()) {
      const key = searchKey(q.q);
      params.push(`%${key.replace(/[\\%_]/g, (m) => '\\' + m)}%`);
      const p = `$${params.length}`;
      // translate() mirrors searchKey() on the database side.
      where.push(`(translate(regexp_replace(lower(ch.full_name), '[\\u064B-\\u065F\\u0670\\u0640]', '', 'g'), 'أإآٱةى', 'ااااهي') LIKE ${p}
                 OR lower(coalesce(ch.name_en, '')) LIKE ${p}
                 OR u.username LIKE ${p}
                 OR EXISTS (SELECT 1 FROM user_contacts uc WHERE uc.user_id = u.id AND uc.normalized LIKE ${p}))`);
      // "0100 123..." typed → match stored "+20100123..." by digits without the leading zero.
      const digits = toLatinDigits(q.q).replace(/\D/g, '').replace(/^0+/, '');
      if (digits.length >= 6) {
        params.push(`%${digits}%`);
        where[where.length - 1] = where[where.length - 1].replace(/\)$/, '') +
          ` OR EXISTS (SELECT 1 FROM user_contacts uc2 WHERE uc2.user_id = u.id AND uc2.normalized LIKE $${params.length}))`;
      }
    }
    const rows = await this.db.many<{
      id: string; username: string; full_name: string; age_months_at_entry: number; birth_date: string | null;
      created_at: Date; specialist_id: string; specialist_name: string; center_id: string; photo_version: number;
      has_photo: boolean; profile_completed_at: Date | null; uses_default_password: boolean; last_login_at: Date | null;
    }>(
      `SELECT u.id, u.username, ch.full_name, ch.age_months_at_entry, to_char(ch.birth_date, 'YYYY-MM-DD') AS birth_date,
              ch.created_at, ch.specialist_id, sp.display_name AS specialist_name, ch.center_id, u.photo_version,
              (u.photo_path IS NOT NULL) AS has_photo, ch.profile_completed_at, u.uses_default_password, u.last_login_at
         FROM children ch
         JOIN users u ON u.id = ch.user_id
         JOIN users sp ON sp.id = ch.specialist_id
        WHERE ${where.join(' AND ')}
        ORDER BY ch.created_at DESC
        LIMIT 500`,
      params,
    );
    return rows.map((r) => ({
      id: r.id,
      username: r.username,
      fullName: r.full_name,
      ageMonthsAtEntry: r.age_months_at_entry,
      birthDate: r.birth_date,
      createdAt: r.created_at,
      specialist: { id: r.specialist_id, name: r.specialist_name },
      centerId: r.center_id,
      hasPhoto: r.has_photo,
      photoVersion: r.photo_version,
      profileComplete: !!r.profile_completed_at,
      usesDefaultPassword: r.uses_default_password,
      lastLoginAt: r.last_login_at,
    }));
  }

  /**
   * Creates a child account: username = first name + 3 random letters (fixed forever),
   * password = the platform default. The response carries the credentials once, plus
   * the next step for the app (the assessment).
   */
  async create(actor: AuthUser, dto: CreateChildDto, ip?: string) {
    if (actor.role === 'child') throw forbidden();

    let specialistId: string;
    if (isPlatform(actor)) {
      if (!dto.specialistId) throw badRequest('INVALID_SPECIALIST', 'Choose a specialist', { specialistId: 'required' });
      specialistId = dto.specialistId;
    } else if (isCenterAdmin(actor)) {
      specialistId = dto.specialistId ?? actor.id;
    } else {
      // A plain specialist always creates children for themselves.
      specialistId = actor.id;
    }

    const ageMonths = dto.ageYears * 12 + (dto.ageMonths ?? 0);
    if (ageMonths > 216) throw badRequest('VALIDATION_FAILED', 'Age is out of range', { ageYears: 'max' });

    const result = await this.db.tx(async (tx) => {
      const { centerId } = await this.assertSpecialist(specialistId, isPlatform(actor) ? dto.centerId ?? null : actor.centerId, tx);
      const username = await this.accounts.uniqueChildUsername(dto.fullName, dto.nameEn, tx);
      const password = this.accounts.childDefaultPassword;
      const childId = await this.accounts.createUser(
        { centerId, role: 'child', username, displayName: dto.fullName, password, usesDefaultPassword: true, createdBy: actor.id },
        tx,
      );
      await this.db.exec(
        `INSERT INTO children (user_id, center_id, specialist_id, full_name, name_en, age_months_at_entry)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [childId, centerId, specialistId, dto.fullName.trim(), dto.nameEn?.trim() || null, ageMonths],
        tx,
      );
      if (dto.phone?.trim()) {
        await this.accounts.addContact(childId, centerId, { kind: 'phone', value: dto.phone, label: 'guardian', isPrimary: true }, tx);
      }
      await this.audit.log({ centerId, actorId: actor.id, action: 'child.created', entity: 'user', entityId: childId,
        meta: { specialistId, ageMonths }, ip }, tx);
      return { childId, username, password };
    });

    return {
      child: await this.profile.view(result.childId),
      credentials: { username: result.username, password: result.password },
      next: { step: 'assessment', childId: result.childId },
    };
  }

  async get(actor: AuthUser, childId: string) {
    await this.profile.assertAccess(actor, childId, 'see');
    await this.profile.childRef(childId); // 404 when the id is a staff account
    return this.profile.view(childId);
  }

  /** Admins (and the platform) move a child to another specialist of the same center. */
  async assignSpecialist(actor: AuthUser, childId: string, dto: AssignSpecialistDto, ip?: string) {
    const ref = await this.profile.childRef(childId);
    if (!isPlatform(actor) && !(isCenterAdmin(actor) && actor.centerId === ref.centerId)) throw notFound('Child');
    await this.db.tx(async (tx) => {
      await this.assertSpecialist(dto.specialistId, ref.centerId, tx);
      await this.db.exec('UPDATE children SET specialist_id = $2, updated_at = now() WHERE user_id = $1', [childId, dto.specialistId], tx);
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'child.reassigned', entity: 'user', entityId: childId,
        meta: { from: ref.specialistId, to: dto.specialistId }, ip }, tx);
    });
    return this.profile.view(childId);
  }

  /** The child's specialist (or an admin) sets a new password, or resets it to the default. All devices sign out. */
  async resetPassword(actor: AuthUser, childId: string, dto: ResetPasswordDto, ip?: string) {
    const ref = await this.profile.childRef(childId);
    if (!canManageChild(actor, ref)) throw notFound('Child');
    const password = dto.newPassword || this.accounts.childDefaultPassword;
    if (dto.newPassword) this.accounts.assertStrongPassword(dto.newPassword);
    await this.db.tx(async (tx) => {
      await this.accounts.setPassword(childId, password, { usesDefault: password === this.accounts.childDefaultPassword }, tx);
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'child.password_reset', entity: 'user', entityId: childId,
        meta: { toDefault: !dto.newPassword }, ip }, tx);
    });
    const u = await this.db.one<{ username: string }>('SELECT username FROM users WHERE id = $1', [childId]);
    return { credentials: { username: u!.username, password } };
  }

  async listSessions(actor: AuthUser, childId: string) {
    const ref = await this.profile.childRef(childId);
    if (!canManageChild(actor, ref)) throw notFound('Child');
    return this.sessions.listActive(childId);
  }

  async revokeSession(actor: AuthUser, childId: string, sessionId: string, ip?: string) {
    const ref = await this.profile.childRef(childId);
    if (!canManageChild(actor, ref)) throw notFound('Child');
    await this.sessions.revoke(childId, sessionId, 'signed_out_by_staff');
    await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'child.session_revoked', entity: 'session', entityId: sessionId, ip });
  }

  async revokeAllSessions(actor: AuthUser, childId: string, ip?: string) {
    const ref = await this.profile.childRef(childId);
    if (!canManageChild(actor, ref)) throw notFound('Child');
    const count = await this.sessions.revokeAll(childId, 'signed_out_by_staff');
    await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'child.sessions_revoked', entity: 'user', entityId: childId, meta: { count }, ip });
    return { count };
  }
}
