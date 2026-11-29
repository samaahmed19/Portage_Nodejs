import { Inject, Injectable } from '@nestjs/common';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import type { AuthUser } from '../common/auth/auth-user';
import { sniffImage } from '../profile/profile.service';
import { SaveDevTeamDto } from './dev-team.dto';
import { DevMember, checkMembers, cleanMember } from './dev-team.rules';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const FOLDER = 'dev-team';

/** Phase 7: the development team page (ported from CS Gawda's api/Developers). Public read, platform owner edits. */
@Injectable()
export class DevTeamService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async view() {
    const doc = await this.db.one<{ members: DevMember[]; version: number; updated_at: Date }>(
      'SELECT members, version, updated_at FROM dev_team WHERE id = 1',
    );
    const photos = await this.db.many<{ member_id: string; version: number }>('SELECT member_id, version FROM dev_team_photos');
    const pv = new Map(photos.map((p) => [p.member_id, p.version]));
    return {
      version: doc?.version ?? 0,
      updatedAt: doc?.updated_at ?? null,
      // photoVersion: null = no photo; otherwise add ?v= to the photo URL so a new photo is never served from cache.
      members: (doc?.members ?? []).map((m) => ({ ...m, photoVersion: pv.get(m.id) ?? null })),
    };
  }

  async save(actor: AuthUser, dto: SaveDevTeamDto, ip?: string) {
    const members: DevMember[] = dto.members.map(cleanMember);
    const problem = checkMembers(members);
    if (problem) throw badRequest('VALIDATION_FAILED', 'The team list is not valid', { members: problem });
    const ids = new Set(members.map((m) => m.id));
    const removed: string[] = [];
    await this.db.tx(async (tx) => {
      // Row lock: two owners saving at once apply one after the other.
      await tx.query('SELECT 1 FROM dev_team WHERE id = 1 FOR UPDATE');
      await tx.query(
        `INSERT INTO dev_team (id, members, version, updated_by, updated_at) VALUES (1, $1::jsonb, 1, $2, now())
         ON CONFLICT (id) DO UPDATE SET members = EXCLUDED.members, version = dev_team.version + 1,
           updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [JSON.stringify(members), actor.id],
      );
      // Photos of members who were removed go too.
      const gone = await tx.query<{ member_id: string; photo_path: string }>(
        'DELETE FROM dev_team_photos WHERE NOT (member_id = ANY($1::text[])) RETURNING member_id, photo_path',
        [[...ids]],
      );
      for (const g of gone.rows) removed.push(g.photo_path);
      await this.audit.log({ actorId: actor.id, action: 'dev_team.updated', entity: 'dev_team', meta: { members: members.length }, ip }, tx);
    });
    for (const p of removed) await unlink(resolve(this.env.uploadsDir, p)).catch(() => undefined);
    return this.view();
  }

  private async assertMember(memberId: string) {
    const r = await this.db.one<{ found: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM dev_team, jsonb_array_elements(members) m WHERE m->>'id' = $1) AS found`,
      [memberId],
    );
    if (!r?.found) throw notFound('Member');
  }

  async setPhoto(actor: AuthUser, memberId: string, file: { buffer: Buffer; size: number } | undefined, ip?: string) {
    await this.assertMember(memberId);
    if (!file?.buffer?.length) throw new AppError(400, 'UNSUPPORTED_FILE', 'No image was sent');
    if (file.size > MAX_PHOTO_BYTES) throw new AppError(413, 'FILE_TOO_LARGE', 'The image must be 2 MB or less');
    const ext = sniffImage(file.buffer);
    if (!ext) throw new AppError(400, 'UNSUPPORTED_FILE', 'Only JPG, PNG or WebP images are accepted');
    await mkdir(resolve(this.env.uploadsDir, FOLDER), { recursive: true });
    const relPath = join(FOLDER, `${memberId}-${Date.now()}.${ext}`);
    await writeFile(resolve(this.env.uploadsDir, relPath), file.buffer);
    const old = await this.db.one<{ photo_path: string }>('SELECT photo_path FROM dev_team_photos WHERE member_id = $1', [memberId]);
    await this.db.exec(
      `INSERT INTO dev_team_photos (member_id, photo_path) VALUES ($1, $2)
       ON CONFLICT (member_id) DO UPDATE SET photo_path = EXCLUDED.photo_path, version = dev_team_photos.version + 1, updated_at = now()`,
      [memberId, relPath],
    );
    if (old?.photo_path) await unlink(resolve(this.env.uploadsDir, old.photo_path)).catch(() => undefined);
    await this.audit.log({ actorId: actor.id, action: 'dev_team.photo_set', entity: 'dev_team', meta: { memberId }, ip });
    return this.view();
  }

  async removePhoto(actor: AuthUser, memberId: string, ip?: string) {
    const r = await this.db.one<{ photo_path: string }>('DELETE FROM dev_team_photos WHERE member_id = $1 RETURNING photo_path', [memberId]);
    if (!r) throw notFound('Photo');
    await unlink(resolve(this.env.uploadsDir, r.photo_path)).catch(() => undefined);
    await this.audit.log({ actorId: actor.id, action: 'dev_team.photo_removed', entity: 'dev_team', meta: { memberId }, ip });
    return this.view();
  }

  /** Public on purpose: the team chose these photos for the public "about" page (sign-in screen). */
  async readPhoto(memberId: string): Promise<{ data: Buffer; type: string }> {
    const r = await this.db.one<{ photo_path: string }>('SELECT photo_path FROM dev_team_photos WHERE member_id = $1', [memberId]);
    if (!r) throw notFound('Photo');
    const data = await readFile(resolve(this.env.uploadsDir, r.photo_path)).catch(() => null);
    if (!data) throw notFound('Photo');
    const ext = r.photo_path.split('.').pop();
    return { data, type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' };
  }
}
