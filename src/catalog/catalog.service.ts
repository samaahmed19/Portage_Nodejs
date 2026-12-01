import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { normalizeArabic, rowsFromTable } from '../common/portage/catalog-rules';
import { readTable } from './file-readers';
import { ImportCommitDto, ImportRowDto, ListActivitiesQuery, UpdateDomainDto } from './catalog.dto';

interface ActivityRow {
  id: string;
  domain_id: string;
  item_no: number;
  age_label: string | null;
  age_from_months: number;
  age_to_months: number;
  text_ar: string;
  text_en: string | null;
  notes: string | null;
}

const toView = (r: ActivityRow) => ({
  id: r.id,
  domainId: r.domain_id,
  itemNo: r.item_no,
  ageLabel: r.age_label,
  ageFromMonths: r.age_from_months,
  ageToMonths: r.age_to_months,
  textAr: r.text_ar,
  textEn: r.text_en,
  notes: r.notes,
});

/** Max file size for imports (Excel / CSV / PDF). */
export const IMPORT_MAX_BYTES = 10 * 1024 * 1024;

/**
 * The Portage activity catalog, shared by every center. Read by staff; managed by the platform owner.
 * Running assessments keep their own frozen copy, so edits here only affect new assessments.
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
  ) {}

  async domains() {
    const rows = await this.db.many<{
      id: string; name_ar: string; name_en: string; sort_order: number; in_assessment: boolean; activities: number;
    }>(
      `SELECT d.id, d.name_ar, d.name_en, d.sort_order, d.in_assessment,
              (SELECT count(*)::int FROM portage_activities a WHERE a.domain_id = d.id AND a.deleted_at IS NULL) AS activities
         FROM portage_domains d ORDER BY d.sort_order, d.id`,
    );
    return rows.map((r) => ({
      id: r.id, nameAr: r.name_ar, nameEn: r.name_en, sortOrder: r.sort_order, inAssessment: r.in_assessment, activities: r.activities,
    }));
  }

  async updateDomain(actor: AuthUser, id: string, dto: UpdateDomainDto, ip?: string) {
    const n = await this.db.exec(
      `UPDATE portage_domains SET name_ar = COALESCE($2, name_ar), name_en = COALESCE($3, name_en),
              sort_order = COALESCE($4, sort_order), updated_at = now()
        WHERE id = $1`,
      [id, dto.nameAr?.trim() ?? null, dto.nameEn?.trim() ?? null, dto.sortOrder ?? null],
    );
    if (!n) throw notFound('Domain');
    await this.audit.log({ actorId: actor.id, action: 'catalog.domain_updated', entity: 'domain', meta: { id, ...dto }, ip });
    return (await this.domains()).find((d) => d.id === id);
  }

  async list(q: ListActivitiesQuery) {
    const params: unknown[] = [];
    const where = ['a.deleted_at IS NULL'];
    if (q.domainId) { params.push(q.domainId); where.push(`a.domain_id = $${params.length}`); }
    if (q.maxAgeMonths !== undefined) { params.push(q.maxAgeMonths); where.push(`a.age_from_months <= $${params.length}`); }
    const rows = await this.db.many<ActivityRow>(
      `SELECT a.id, a.domain_id, a.item_no, a.age_label, a.age_from_months, a.age_to_months, a.text_ar, a.text_en, a.notes
         FROM portage_activities a JOIN portage_domains d ON d.id = a.domain_id
        WHERE ${where.join(' AND ')}
        ORDER BY d.sort_order, a.item_no`,
      params,
    );
    const key = q.q?.trim() ? normalizeArabic(q.q) : '';
    const filtered = key
      ? rows.filter((r) => normalizeArabic(`${r.text_ar} ${r.text_en ?? ''} ${r.item_no}`).includes(key))
      : rows;
    return filtered.map(toView);
  }

  /** Reads an uploaded file and returns the rows to review (nothing is saved). */
  async preview(file: { buffer: Buffer; size: number; originalname?: string } | undefined) {
    if (!file?.buffer?.length) throw badRequest('UNSUPPORTED_FILE', 'No file was sent');
    const { format, table } = await readTable(file.buffer);
    const { rows, headerErrors } = rowsFromTable(table);
    const byDomain: Record<string, number> = {};
    for (const r of rows) if (r.domainId) byDomain[r.domainId] = (byDomain[r.domainId] ?? 0) + 1;
    return {
      format,
      fileName: file.originalname ?? null,
      headerErrors,
      rows,
      summary: {
        total: rows.length,
        withErrors: rows.filter((r) => r.errors.length).length,
        withWarnings: rows.filter((r) => r.warnings.length).length,
        byDomain,
      },
    };
  }

  private validateRows(rows: ImportRowDto[]): void {
    const fields: Record<string, string> = {};
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      if (r.ageToMonths < r.ageFromMonths) fields[`rows.${i}`] = 'age_range';
      const k = `${r.domainId}:${r.itemNo}`;
      if (seen.has(k)) fields[`rows.${i}`] = 'duplicate_number';
      seen.add(k);
    });
    if (Object.keys(fields).length) throw badRequest('VALIDATION_FAILED', 'Some rows need fixing', fields);
  }

  /** Writes rows into the catalog inside `tx` (replace: the rows become the whole book; merge: same number updated). */
  private async apply(tx: Queryable, rows: ImportRowDto[], mode: 'replace' | 'merge', actorId: string | null) {
    let inserted = 0;
    let updated = 0;
    let removed = 0;
    if (mode === 'replace') {
      // Soft delete: running and finished assessments keep their own frozen copy of each activity.
      removed = await this.db.exec('UPDATE portage_activities SET deleted_at = now() WHERE deleted_at IS NULL', [], tx);
    }
    for (const r of rows) {
      const values = [r.ageLabel?.trim() || null, r.ageFromMonths, r.ageToMonths, r.textAr.trim(), r.textEn?.trim() || null, r.notes?.trim() || null];
      const n = mode === 'merge'
        ? await this.db.exec(
            `UPDATE portage_activities SET age_label = $3, age_from_months = $4, age_to_months = $5, text_ar = $6,
                    text_en = $7, notes = $8, updated_at = now()
              WHERE domain_id = $1 AND item_no = $2 AND deleted_at IS NULL`,
            [r.domainId, r.itemNo, ...values],
            tx,
          )
        : 0;
      if (n) {
        updated++;
        continue;
      }
      await this.db.exec(
        `INSERT INTO portage_activities (id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [uuidv7(), r.domainId, r.itemNo, ...values, actorId],
        tx,
      );
      inserted++;
    }
    return { inserted, updated, removed };
  }

  /**
   * Phase 8: every change of the book is kept as a version (the whole book as it stood after the change),
   * so the owner can go back to the default book or to an earlier one. The first version is the default.
   */
  private async snapshot(tx: Queryable, kind: 'import' | 'restore' | 'seed', label: string, actorId: string | null): Promise<string> {
    const rows = await this.db.many<ActivityRow>(
      `SELECT id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, notes
         FROM portage_activities WHERE deleted_at IS NULL ORDER BY domain_id, item_no`,
      [],
      tx,
    );
    const data = rows.map((r) => ({
      domainId: r.domain_id, itemNo: r.item_no, ageLabel: r.age_label, ageFromMonths: r.age_from_months, ageToMonths: r.age_to_months,
      textAr: r.text_ar, textEn: r.text_en, notes: r.notes,
    }));
    const hasDefault = await this.db.one('SELECT 1 FROM catalog_versions WHERE is_default', [], tx);
    const id = uuidv7();
    await this.db.exec(
      `INSERT INTO catalog_versions (id, kind, label, rows, activity_count, is_default, created_by)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)`,
      [id, kind, label.slice(0, 120), JSON.stringify(data), data.length, !hasDefault, actorId],
      tx,
    );
    return id;
  }

  /** Saves reviewed rows: the whole catalog (replace) or on top of it (merge), in one transaction. */
  async commit(actor: AuthUser | null, dto: ImportCommitDto, ip?: string, label?: string) {
    this.validateRows(dto.rows);
    const result = await this.db.tx(async (tx) => {
      const r = await this.apply(tx, dto.rows, dto.mode, actor?.id ?? null);
      await this.snapshot(tx, actor ? 'import' : 'seed', label ?? (actor ? `import (${dto.mode})` : 'portage.csv'), actor?.id ?? null);
      await this.audit.log({ actorId: actor?.id ?? null, action: 'catalog.imported', entity: 'catalog', meta: { mode: dto.mode, ...r }, ip }, tx);
      return r;
    });
    return { ...result, domains: await this.domains() };
  }

  /** The kept versions of the book, newest first (without their rows). */
  async versions() {
    const rows = await this.db.many<{
      id: string; kind: string; label: string; activity_count: number; is_default: boolean; created_at: Date; created_by_name: string | null;
    }>(
      `SELECT v.id, v.kind, v.label, v.activity_count, v.is_default, v.created_at, u.display_name AS created_by_name
         FROM catalog_versions v LEFT JOIN users u ON u.id = v.created_by
        ORDER BY v.created_at DESC LIMIT 50`,
    );
    const latest = rows[0]?.id ?? null;
    return rows.map((r) => ({
      id: r.id, kind: r.kind, label: r.label, activities: r.activity_count, isDefault: r.is_default,
      isCurrent: r.id === latest, createdAt: r.created_at, createdByName: r.created_by_name,
    }));
  }

  /** Puts a kept version back as the whole book (soft-replace), and records that as a new version. */
  async restore(actor: AuthUser, versionId: string | 'default', ip?: string) {
    const v = await this.db.one<{ id: string; label: string; rows: ImportRowDto[]; is_default: boolean }>(
      versionId === 'default'
        ? 'SELECT id, label, rows, is_default FROM catalog_versions WHERE is_default ORDER BY created_at LIMIT 1'
        : 'SELECT id, label, rows, is_default FROM catalog_versions WHERE id = $1',
      versionId === 'default' ? [] : [versionId],
    );
    if (!v) throw new AppError(404, 'NO_DEFAULT_BOOK', 'There is no default book yet: import portage.csv first');
    if (!v.rows.length) throw badRequest('VALIDATION_FAILED', 'This version is empty');
    const result = await this.db.tx(async (tx) => {
      const r = await this.apply(tx, v.rows, 'replace', actor.id);
      await this.snapshot(tx, 'restore', v.is_default ? 'default book' : `restored: ${v.label}`, actor.id);
      await this.audit.log({ actorId: actor.id, action: 'catalog.restored', entity: 'catalog', meta: { versionId: v.id, isDefault: v.is_default, ...r }, ip }, tx);
      return r;
    });
    return { ...result, domains: await this.domains(), versions: await this.versions() };
  }

  async isEmpty(): Promise<boolean> {
    return !(await this.db.one('SELECT 1 FROM portage_activities WHERE deleted_at IS NULL LIMIT 1'));
  }
}
