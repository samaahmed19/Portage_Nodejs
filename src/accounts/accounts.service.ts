import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService, Queryable } from '../database/db.service';
import { badRequest, conflict } from '../common/errors/app-error';
import { Role } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { childUsername, isValidUsername, normalizeUsername } from '../common/text/username';
import { ContactKind, LOGIN_KINDS, isValidEmail, isLikelyPhone, normalizeContact } from '../common/text/contacts';

export interface NewUser {
  centerId: string | null;
  role: Role;
  username: string;
  displayName: string;
  password: string;
  isAdmin?: boolean;
  isMainAdmin?: boolean;
  isHidden?: boolean;
  usesDefaultPassword?: boolean;
  createdBy?: string | null;
}

export interface ContactInput {
  kind: ContactKind;
  value: string;
  label?: string | null;
  isPrimary?: boolean;
}

export interface ContactRow {
  id: string;
  kind: ContactKind;
  value: string;
  label: string | null;
  is_primary: boolean;
  login_enabled: boolean;
  sort_order: number;
}

/** Fields a child profile needs before phones/emails become sign-in identifiers. */
export const CHILD_REQUIRED_FIELDS = ['guardianName', 'guardianRelation', 'birthDate', 'gender', 'phone'] as const;
export type ChildRequiredField = (typeof CHILD_REQUIRED_FIELDS)[number];

export const MIN_PASSWORD_LENGTH = 8;

/** Shared account rules used by auth, platform, staff, children and profile. */
@Injectable()
export class AccountsService {
  constructor(
    private readonly db: DbService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  /** Compared against when an account does not exist, so the response time does not reveal it. */
  readonly dummyHash = bcrypt.hashSync(`portage-dummy-${Date.now()}`, 10);

  get childDefaultPassword(): string {
    return this.env.childDefaultPassword;
  }

  hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  assertStrongPassword(password: string): void {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
      throw badRequest('WEAK_PASSWORD', `Password must be ${MIN_PASSWORD_LENGTH}-128 characters`, { password: 'weak' });
    }
  }

  /** Validates and lower-cases a username typed by an admin; 409 if taken. */
  async assertUsernameFree(raw: string, db: Queryable = this.db.pool): Promise<string> {
    const username = normalizeUsername(raw);
    if (!isValidUsername(username)) {
      throw badRequest('VALIDATION_FAILED', 'Invalid username', { username: 'invalid' });
    }
    const taken = await this.db.one('SELECT 1 FROM users WHERE username = $1', [username], db);
    if (taken) throw conflict({ username: 'taken' });
    return username;
  }

  /** Child username = first name in Latin letters + 3 random letters; retried until unique. */
  async uniqueChildUsername(fullName: string, nameEn: string | null | undefined, db: Queryable): Promise<string> {
    for (let attempt = 0; attempt < 25; attempt++) {
      const candidate = childUsername(fullName, nameEn);
      const taken = await this.db.one('SELECT 1 FROM users WHERE username = $1', [candidate], db);
      if (!taken) return candidate;
    }
    throw new Error('Could not generate a unique username');
  }

  async createUser(input: NewUser, db: Queryable): Promise<string> {
    const id = uuidv7();
    await this.db.exec(
      `INSERT INTO users (id, center_id, role, username, display_name, password_hash, is_admin, is_main_admin,
                          is_hidden, uses_default_password, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        id,
        input.centerId,
        input.role,
        input.username,
        input.displayName.trim(),
        await this.hashPassword(input.password),
        input.role === 'center_admin' ? true : !!input.isAdmin,
        !!input.isMainAdmin,
        !!input.isHidden,
        !!input.usesDefaultPassword,
        input.createdBy ?? null,
      ],
      db,
    );
    return id;
  }

  /** Sets a new password and signs every device out (sessions_valid_after + revoke). */
  async setPassword(userId: string, password: string, opts: { usesDefault: boolean; keepSessionId?: string }, db: Queryable): Promise<void> {
    await this.db.exec(
      `UPDATE users
          SET password_hash = $2, uses_default_password = $3, failed_logins = 0, locked_until = NULL,
              sessions_valid_after = CASE WHEN $4::uuid IS NULL THEN now() ELSE sessions_valid_after END,
              updated_at = now()
        WHERE id = $1`,
      [userId, await this.hashPassword(password), opts.usesDefault, opts.keepSessionId ?? null],
      db,
    );
    await this.db.exec(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'password_changed'
        WHERE user_id = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR id <> $2)`,
      [userId, opts.keepSessionId ?? null],
      db,
    );
  }

  // ---------------------------------------------------------------- contacts

  validateContacts(contacts: ContactInput[]): void {
    const fields: Record<string, string> = {};
    contacts.forEach((c, i) => {
      const v = (c.value ?? '').trim();
      if (!v) fields[`contacts.${i}`] = 'empty';
      else if (c.kind === 'email' && !isValidEmail(v)) fields[`contacts.${i}`] = 'invalid_email';
      else if ((c.kind === 'phone' || c.kind === 'whatsapp') && !isLikelyPhone(v)) fields[`contacts.${i}`] = 'invalid_phone';
    });
    if (contacts.length > 20) fields.contacts = 'too_many';
    if (Object.keys(fields).length) throw badRequest('VALIDATION_FAILED', 'Validation failed', fields);
  }

  /** Replaces all contacts of a user (validated), keeping at most one primary per kind. */
  async replaceContacts(userId: string, centerId: string | null, contacts: ContactInput[], db: Queryable): Promise<void> {
    this.validateContacts(contacts);
    await this.db.exec('DELETE FROM user_contacts WHERE user_id = $1', [userId], db);
    const primarySeen = new Set<string>();
    for (let i = 0; i < contacts.length; i++) {
      const c = contacts[i];
      const isPrimary = !!c.isPrimary && !primarySeen.has(c.kind);
      if (isPrimary) primarySeen.add(c.kind);
      await this.db.exec(
        `INSERT INTO user_contacts (id, user_id, center_id, kind, value, normalized, label, is_primary, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [uuidv7(), userId, centerId, c.kind, c.value.trim(), normalizeContact(c.kind, c.value), c.label?.trim() || null, isPrimary, i],
        db,
      );
    }
  }

  async addContact(userId: string, centerId: string | null, contact: ContactInput, db: Queryable): Promise<void> {
    this.validateContacts([contact]);
    const next = await this.db.one<{ n: number }>(
      'SELECT COALESCE(MAX(sort_order) + 1, 0)::int AS n FROM user_contacts WHERE user_id = $1',
      [userId],
      db,
    );
    await this.db.exec(
      `INSERT INTO user_contacts (id, user_id, center_id, kind, value, normalized, label, is_primary, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [uuidv7(), userId, centerId, contact.kind, contact.value.trim(), normalizeContact(contact.kind, contact.value),
        contact.label?.trim() || null, !!contact.isPrimary, next?.n ?? 0],
      db,
    );
  }

  listContacts(userId: string, db: Queryable = this.db.pool): Promise<ContactRow[]> {
    return this.db.many<ContactRow>(
      `SELECT id, kind, value, label, is_primary, login_enabled, sort_order
         FROM user_contacts WHERE user_id = $1 ORDER BY sort_order, created_at`,
      [userId],
      db,
    );
  }

  /**
   * Turns phones/emails into sign-in identifiers when `allow` is true and the value is not
   * already a sign-in identifier of another account. Returns the values that could not be enabled.
   */
  async refreshLoginContacts(userId: string, allow: boolean, db: Queryable): Promise<string[]> {
    if (!allow) {
      await this.db.exec('UPDATE user_contacts SET login_enabled = false WHERE user_id = $1 AND login_enabled', [userId], db);
      return [];
    }
    const rows = await this.db.many<{ id: string; normalized: string; value: string; login_enabled: boolean }>(
      `SELECT id, normalized, value, login_enabled FROM user_contacts
        WHERE user_id = $1 AND kind = ANY($2::text[]) ORDER BY sort_order, created_at`,
      [userId, LOGIN_KINDS as unknown as string[]],
      db,
    );
    const conflicts: string[] = [];
    const mine = new Set<string>();
    for (const r of rows) {
      if (r.login_enabled) {
        mine.add(r.normalized);
        continue;
      }
      if (mine.has(r.normalized)) continue; // the same number twice on one profile
      const updated = await this.db.exec(
        `UPDATE user_contacts SET login_enabled = true
          WHERE id = $1
            AND NOT EXISTS (SELECT 1 FROM user_contacts o WHERE o.normalized = $2 AND o.login_enabled AND o.id <> $1)`,
        [r.id, r.normalized],
        db,
      );
      if (updated) mine.add(r.normalized);
      else conflicts.push(r.value);
    }
    return conflicts;
  }
}
