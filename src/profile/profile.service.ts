import { Inject, Injectable } from '@nestjs/common';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService, Queryable } from '../database/db.service';
import { AccountsService, CHILD_REQUIRED_FIELDS, ChildRequiredField, ContactInput } from '../accounts/accounts.service';
import { AuditService } from '../audit/audit.service';
import { AppError, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, Role, canManageChild, canSeeChild, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { ReplaceContactsDto, UpdateProfileDto } from './profile.dto';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

interface ProfileRow {
  id: string;
  center_id: string | null;
  role: Role;
  username: string;
  display_name: string;
  is_admin: boolean;
  is_main_admin: boolean;
  is_hidden: boolean;
  locale: 'ar' | 'en';
  theme: 'system' | 'light' | 'dark';
  photo_path: string | null;
  photo_version: number;
  uses_default_password: boolean;
  last_login_at: Date | null;
  created_at: Date;
  // child columns (null for staff)
  specialist_id: string | null;
  specialist_name: string | null;
  full_name: string | null;
  name_en: string | null;
  birth_date: string | null;
  age_months_at_entry: number | null;
  gender: 'male' | 'female' | null;
  guardian_name: string | null;
  guardian_relation: string | null;
  address: string | null;
  notes: string | null;
  profile_completed_at: Date | null;
  child_created_at: Date | null;
}

/** Image type from the file's first bytes (never from the name or the client's mime type). */
export function sniffImage(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Whole months between two dates. */
export function monthsBetween(from: Date, to: Date): number {
  let m = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) m -= 1;
  return Math.max(m, 0);
}

/**
 * Profiles of every account type. A child's profile (filled by the guardian or the specialist)
 * also unlocks phone/email sign-in once the required fields are complete.
 */
@Injectable()
export class ProfileService {
  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  private async loadRow(userId: string, db: Queryable = this.db.pool): Promise<ProfileRow | null> {
    return this.db.one<ProfileRow>(
      `SELECT u.id, u.center_id, u.role, u.username, u.display_name, u.is_admin, u.is_main_admin, u.is_hidden,
              u.locale, u.theme, u.photo_path, u.photo_version, u.uses_default_password, u.last_login_at, u.created_at,
              ch.specialist_id, sp.display_name AS specialist_name, ch.full_name, ch.name_en,
              to_char(ch.birth_date, 'YYYY-MM-DD') AS birth_date, ch.age_months_at_entry, ch.gender,
              ch.guardian_name, ch.guardian_relation, ch.address, ch.notes, ch.profile_completed_at,
              ch.created_at AS child_created_at
         FROM users u
         LEFT JOIN children ch ON ch.user_id = u.id
         LEFT JOIN users sp ON sp.id = ch.specialist_id
        WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [userId],
      db,
    );
  }

  /** Child reference for access checks, or 404. */
  async childRef(childId: string, db: Queryable = this.db.pool): Promise<ChildRef> {
    const r = await this.db.one<{ user_id: string; center_id: string; specialist_id: string }>(
      `SELECT ch.user_id, ch.center_id, ch.specialist_id
         FROM children ch JOIN users u ON u.id = ch.user_id
        WHERE ch.user_id = $1 AND u.deleted_at IS NULL`,
      [childId],
      db,
    );
    if (!r) throw notFound('Child');
    return { userId: r.user_id, centerId: r.center_id, specialistId: r.specialist_id };
  }

  /** Checks that `actor` may see (or manage) account `targetId`; 404 otherwise (no existence leak). */
  async assertAccess(actor: AuthUser, targetId: string, mode: 'see' | 'manage'): Promise<void> {
    if (actor.id === targetId) return;
    const row = await this.db.one<{ center_id: string | null; role: Role; is_hidden: boolean; is_main_admin: boolean }>(
      'SELECT center_id, role, is_hidden, is_main_admin FROM users WHERE id = $1 AND deleted_at IS NULL',
      [targetId],
    );
    if (!row) throw notFound('Account');
    if (isPlatform(actor)) return;
    if (row.role === 'child') {
      const ref = await this.childRef(targetId);
      const ok = mode === 'manage' ? canManageChild(actor, ref) : canSeeChild(actor, ref);
      if (!ok) throw notFound('Account');
      return;
    }
    // Staff accounts: admins of the same center; hidden accounts stay invisible to them.
    if (row.center_id !== actor.centerId || row.is_hidden || !isCenterAdmin(actor)) throw notFound('Account');
    if (mode === 'manage' && row.is_main_admin && !actor.isMainAdmin) throw notFound('Account');
  }

  async view(userId: string) {
    const r = await this.loadRow(userId);
    if (!r) throw notFound('Account');
    const contacts = await this.accounts.listContacts(userId);
    const base = {
      id: r.id,
      role: r.role,
      username: r.username,
      displayName: r.display_name,
      isAdmin: r.is_admin,
      isMainAdmin: r.is_main_admin,
      locale: r.locale,
      theme: r.theme,
      hasPhoto: !!r.photo_path,
      photoVersion: r.photo_version,
      usesDefaultPassword: r.uses_default_password,
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
      contacts: contacts.map((c) => ({
        id: c.id, kind: c.kind, value: c.value, label: c.label, isPrimary: c.is_primary, loginEnabled: c.login_enabled,
      })),
    };
    if (r.role !== 'child') return { ...base, child: null };

    const missing = this.missingChildFields(r, contacts.some((c) => c.kind === 'phone'));
    const now = new Date();
    const ageMonthsNow = r.birth_date
      ? monthsBetween(new Date(r.birth_date), now)
      : (r.age_months_at_entry ?? 0) + monthsBetween(r.child_created_at ?? now, now);
    return {
      ...base,
      child: {
        fullName: r.full_name,
        nameEn: r.name_en,
        birthDate: r.birth_date,
        ageMonthsAtEntry: r.age_months_at_entry,
        ageMonthsNow,
        gender: r.gender,
        guardianName: r.guardian_name,
        guardianRelation: r.guardian_relation,
        address: r.address,
        notes: r.notes,
        specialist: r.specialist_id ? { id: r.specialist_id, name: r.specialist_name } : null,
        profileComplete: missing.length === 0,
        missing,
      },
    };
  }

  private missingChildFields(r: ProfileRow, hasPhone: boolean): ChildRequiredField[] {
    const present: Record<ChildRequiredField, boolean> = {
      guardianName: !!r.guardian_name?.trim(),
      guardianRelation: !!r.guardian_relation?.trim(),
      birthDate: !!r.birth_date,
      gender: !!r.gender,
      phone: hasPhone,
    };
    return CHILD_REQUIRED_FIELDS.filter((f) => !present[f]);
  }

  /** Recomputes completeness and the sign-in identifiers of a child. Returns contacts that could not be enabled. */
  private async refreshChild(userId: string, db: Queryable): Promise<string[]> {
    const r = await this.loadRow(userId, db);
    if (!r || r.role !== 'child') return [];
    const contacts = await this.accounts.listContacts(userId, db);
    const complete = this.missingChildFields(r, contacts.some((c) => c.kind === 'phone')).length === 0;
    await this.db.exec(
      `UPDATE children SET profile_completed_at = CASE WHEN $2 THEN COALESCE(profile_completed_at, now()) ELSE NULL END,
              updated_at = now()
        WHERE user_id = $1`,
      [userId, complete],
      db,
    );
    return this.accounts.refreshLoginContacts(userId, complete, db);
  }

  async update(actor: AuthUser, targetId: string, dto: UpdateProfileDto, ip?: string) {
    await this.assertAccess(actor, targetId, 'manage');
    let loginConflicts: string[] = [];
    await this.db.tx(async (tx) => {
      const r = await this.loadRow(targetId, tx);
      if (!r) throw notFound('Account');
      await this.db.exec(
        `UPDATE users SET display_name = COALESCE($2, display_name), locale = COALESCE($3, locale),
                theme = COALESCE($4, theme), updated_at = now()
          WHERE id = $1`,
        [targetId, dto.child?.fullName?.trim() || dto.displayName?.trim() || null, actor.id === targetId ? dto.locale ?? null : null,
          actor.id === targetId ? dto.theme ?? null : null],
        tx,
      );
      if (r.role === 'child' && dto.child) {
        const c = dto.child;
        const opt = (v: string | undefined) => (v === undefined ? null : v.trim());
        await this.db.exec(
          `UPDATE children SET
              full_name = COALESCE($2, full_name),
              name_en = CASE WHEN $3::text IS NULL THEN name_en ELSE NULLIF($3, '') END,
              birth_date = CASE WHEN $4::text IS NULL THEN birth_date ELSE $4::date END,
              gender = COALESCE($5, gender),
              guardian_name = CASE WHEN $6::text IS NULL THEN guardian_name ELSE NULLIF($6, '') END,
              guardian_relation = CASE WHEN $7::text IS NULL THEN guardian_relation ELSE NULLIF($7, '') END,
              address = CASE WHEN $8::text IS NULL THEN address ELSE NULLIF($8, '') END,
              notes = CASE WHEN $9::text IS NULL THEN notes ELSE NULLIF($9, '') END,
              updated_at = now()
            WHERE user_id = $1`,
          [targetId, c.fullName?.trim() || null, opt(c.nameEn), c.birthDate ?? null, c.gender ?? null,
            opt(c.guardianName), opt(c.guardianRelation), opt(c.address), opt(c.notes)],
          tx,
        );
        loginConflicts = await this.refreshChild(targetId, tx);
      }
      await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'profile.updated', entity: 'user', entityId: targetId,
        meta: { fields: [...Object.keys(dto).filter((k) => k !== 'child'), ...Object.keys(dto.child ?? {})] }, ip }, tx);
    });
    return { ...(await this.view(targetId)), loginConflicts };
  }

  async replaceContacts(actor: AuthUser, targetId: string, dto: ReplaceContactsDto, ip?: string) {
    await this.assertAccess(actor, targetId, 'manage');
    let loginConflicts: string[] = [];
    await this.db.tx(async (tx) => {
      const r = await this.loadRow(targetId, tx);
      if (!r) throw notFound('Account');
      await this.accounts.replaceContacts(targetId, r.center_id, dto.contacts as ContactInput[], tx);
      // Staff phones/emails sign in straight away; children's once the profile is complete.
      loginConflicts = r.role === 'child'
        ? await this.refreshChild(targetId, tx)
        : await this.accounts.refreshLoginContacts(targetId, true, tx);
      await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'profile.contacts_replaced', entity: 'user', entityId: targetId,
        meta: { count: dto.contacts.length }, ip }, tx);
    });
    return { ...(await this.view(targetId)), loginConflicts };
  }

  // ------------------------------------------------------------------ photo

  async setPhoto(actor: AuthUser, targetId: string, file: { buffer: Buffer; size: number } | undefined, ip?: string) {
    await this.assertAccess(actor, targetId, 'manage');
    if (!file?.buffer?.length) throw new AppError(400, 'UNSUPPORTED_FILE', 'No image was sent');
    if (file.size > MAX_PHOTO_BYTES) throw new AppError(413, 'FILE_TOO_LARGE', 'The image must be 2 MB or less');
    const ext = sniffImage(file.buffer);
    if (!ext) throw new AppError(400, 'UNSUPPORTED_FILE', 'Only JPG, PNG or WebP images are accepted');

    const r = await this.loadRow(targetId);
    if (!r) throw notFound('Account');
    const folder = join(r.center_id ?? 'platform', 'avatars');
    await mkdir(resolve(this.env.uploadsDir, folder), { recursive: true });
    const relPath = join(folder, `${targetId}-${Date.now()}.${ext}`);
    await writeFile(resolve(this.env.uploadsDir, relPath), file.buffer);

    await this.db.exec(
      'UPDATE users SET photo_path = $2, photo_version = photo_version + 1, updated_at = now() WHERE id = $1',
      [targetId, relPath],
    );
    if (r.photo_path) await unlink(resolve(this.env.uploadsDir, r.photo_path)).catch(() => undefined);
    await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'profile.photo_set', entity: 'user', entityId: targetId, ip });
    return this.view(targetId);
  }

  async removePhoto(actor: AuthUser, targetId: string, ip?: string) {
    await this.assertAccess(actor, targetId, 'manage');
    const r = await this.loadRow(targetId);
    if (!r) throw notFound('Account');
    await this.db.exec(
      'UPDATE users SET photo_path = NULL, photo_version = photo_version + 1, updated_at = now() WHERE id = $1',
      [targetId],
    );
    if (r.photo_path) await unlink(resolve(this.env.uploadsDir, r.photo_path)).catch(() => undefined);
    await this.audit.log({ centerId: r.center_id, actorId: actor.id, action: 'profile.photo_removed', entity: 'user', entityId: targetId, ip });
    return this.view(targetId);
  }

  /** Photo bytes for someone allowed to see the account. Photos are never public URLs. */
  async readPhoto(actor: AuthUser, targetId: string): Promise<{ data: Buffer; type: string }> {
    await this.assertAccess(actor, targetId, 'see');
    const r = await this.db.one<{ photo_path: string | null }>('SELECT photo_path FROM users WHERE id = $1', [targetId]);
    if (!r?.photo_path) throw notFound('Photo');
    const data = await readFile(resolve(this.env.uploadsDir, r.photo_path)).catch(() => null);
    if (!data) throw notFound('Photo');
    const ext = r.photo_path.split('.').pop();
    return { data, type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' };
  }
}
