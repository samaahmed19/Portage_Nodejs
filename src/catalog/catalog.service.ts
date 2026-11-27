import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { badRequest, notFound } from '../common/errors/app-error';
import { AuthUser } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { normalizeArabic, rowsFromTable } from '../common/portage/catalog-rules';
import { toCsv } from '../common/portage/csv';
import { writeXlsxTable } from '../common/portage/xlsx';
import { readTable } from './file-readers';
import { ActivityDto, ImportCommitDto, ImportRowDto, ListActivitiesQuery, UpdateActivityDto, UpdateDomainDto } from './catalog.dto';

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

const EXPORT_HEADER = ['المجال', 'الرقم', 'العمر', 'المهارة / السلوك', 'age_from_months', 'age_to_months', 'ملاحظات', 'text_en'];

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
              in_assessment = COALESCE($4, in_assessment), sort_order = COALESCE($5, sort_order), updated_at = now()
        WHERE id = $1`,
      [id, dto.nameAr?.trim() ?? null, dto.nameEn?.trim() ?? null, dto.inAssessment ?? null, dto.sortOrder ?? null],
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

  private async load(id: string, db: Queryable = this.db.pool): Promise<ActivityRow> {
    const r = await this.db.one<ActivityRow>(
      `SELECT id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, notes
         FROM portage_activities WHERE id = $1 AND deleted_at IS NULL`,
      [id],
      db,
    );
    if (!r) throw notFound('Activity');
    return r;
  }

  /** Makes room for `itemNo` in a domain: every active activity from that number on moves down by one. */
  private async makeRoom(domainId: string, itemNo: number, exceptId: string | null, db: Queryable): Promise<void> {
    const taken = await this.db.one(
      `SELECT 1 FROM portage_activities WHERE domain_id = $1 AND item_no = $2 AND deleted_at IS NULL AND ($3::uuid IS NULL OR id <> $3)`,
      [domainId, itemNo, exceptId],
      db,
    );
    if (!taken) return;
    // Two steps, so the unique (domain, number) index never sees a clash in between.
    await this.db.exec(
      `UPDATE portage_activities SET item_no = item_no + 100000
        WHERE domain_id = $1 AND item_no >= $2 AND deleted_at IS NULL AND ($3::uuid IS NULL OR id <> $3)`,
      [domainId, itemNo, exceptId],
      db,
    );
    await this.db.exec(
      `UPDATE portage_activities SET item_no = item_no - 100000 + 1, updated_at = now()
        WHERE domain_id = $1 AND item_no >= 100000 AND deleted_at IS NULL`,
      [domainId],
      db,
    );
  }

  private assertAges(from: number, to: number): void {
    if (to < from) throw badRequest('VALIDATION_FAILED', 'Age "to" must not be before "from"', { ageToMonths: 'before_from' });
  }

  async create(actor: AuthUser, dto: ActivityDto, ip?: string) {
    this.assertAges(dto.ageFromMonths, dto.ageToMonths);
    const id = uuidv7();
    await this.db.tx(async (tx) => {
      let itemNo = dto.itemNo;
      if (itemNo === undefined) {
        const last = await this.db.one<{ n: number }>(
          'SELECT COALESCE(MAX(item_no), 0)::int AS n FROM portage_activities WHERE domain_id = $1 AND deleted_at IS NULL',
          [dto.domainId],
          tx,
        );
        itemNo = (last?.n ?? 0) + 1;
      } else {
        await this.makeRoom(dto.domainId, itemNo, null, tx);
      }
      await this.db.exec(
        `INSERT INTO portage_activities (id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [id, dto.domainId, itemNo, dto.ageLabel?.trim() || null, dto.ageFromMonths, dto.ageToMonths, dto.textAr.trim(),
          dto.textEn?.trim() || null, dto.notes?.trim() || null, actor.id],
        tx,
      );
      await this.audit.log({ actorId: actor.id, action: 'catalog.activity_created', entity: 'activity', entityId: id, meta: { domainId: dto.domainId, itemNo }, ip }, tx);
    });
    return toView(await this.load(id));
  }

  async update(actor: AuthUser, id: string, dto: UpdateActivityDto, ip?: string) {
    await this.db.tx(async (tx) => {
      const cur = await this.load(id, tx);
      const from = dto.ageFromMonths ?? cur.age_from_months;
      const to = dto.ageToMonths ?? cur.age_to_months;
      this.assertAges(from, to);
      if (dto.itemNo !== undefined && dto.itemNo !== cur.item_no) {
        // Park this activity out of the way, then make room at the new number.
        await this.db.exec('UPDATE portage_activities SET item_no = 999999 WHERE id = $1', [id], tx);
        await this.makeRoom(cur.domain_id, dto.itemNo, id, tx);
      }
      await this.db.exec(
        `UPDATE portage_activities SET
            item_no = COALESCE($2, item_no),
            age_label = CASE WHEN $3::text IS NULL THEN age_label ELSE NULLIF($3, '') END,
            age_from_months = $4, age_to_months = $5,
            text_ar = COALESCE($6, text_ar),
            text_en = CASE WHEN $7::text IS NULL THEN text_en ELSE NULLIF($7, '') END,
            notes = CASE WHEN $8::text IS NULL THEN notes ELSE NULLIF($8, '') END,
            updated_at = now()
          WHERE id = $1`,
        [id, dto.itemNo ?? null, dto.ageLabel ?? null, from, to, dto.textAr?.trim() || null, dto.textEn ?? null, dto.notes ?? null],
        tx,
      );
      await this.audit.log({ actorId: actor.id, action: 'catalog.activity_updated', entity: 'activity', entityId: id, meta: { fields: Object.keys(dto) }, ip }, tx);
    });
    return toView(await this.load(id));
  }

  /** Soft delete: the number stays free; assessments already started keep their copy. */
  async remove(actor: AuthUser, id: string, ip?: string) {
    const n = await this.db.exec('UPDATE portage_activities SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]);
    if (!n) throw notFound('Activity');
    await this.audit.log({ actorId: actor.id, action: 'catalog.activity_deleted', entity: 'activity', entityId: id, ip });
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

  /** Saves reviewed rows: the whole catalog (replace) or on top of it (merge), in one transaction. */
  async commit(actor: AuthUser | null, dto: ImportCommitDto, ip?: string) {
    this.validateRows(dto.rows);
    const result = await this.db.tx(async (tx) => {
      let inserted = 0;
      let updated = 0;
      let removed = 0;
      if (dto.mode === 'replace') {
        removed = await this.db.exec('UPDATE portage_activities SET deleted_at = now() WHERE deleted_at IS NULL', [], tx);
      }
      for (const r of dto.rows) {
        const values = [r.ageLabel?.trim() || null, r.ageFromMonths, r.ageToMonths, r.textAr.trim(), r.textEn?.trim() || null, r.notes?.trim() || null];
        const n = dto.mode === 'merge'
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
          [uuidv7(), r.domainId, r.itemNo, ...values, actor?.id ?? null],
          tx,
        );
        inserted++;
      }
      await this.audit.log({ actorId: actor?.id ?? null, action: 'catalog.imported', entity: 'catalog', meta: { mode: dto.mode, inserted, updated, removed }, ip }, tx);
      return { inserted, updated, removed };
    });
    return { ...result, domains: await this.domains() };
  }

  async exportFile(format: 'csv' | 'xlsx', template = false): Promise<{ data: Buffer; type: string; name: string }> {
    const domains = new Map((await this.domains()).map((d) => [d.id, d.nameAr]));
    const rows: unknown[][] = [EXPORT_HEADER];
    if (template) {
      rows.push(['النمو الحركي', 1, 'صفر - 1', 'اكتب النشاط هنا', 0, 12, '', '']);
    } else {
      for (const a of await this.list({})) {
        rows.push([domains.get(a.domainId) ?? a.domainId, a.itemNo, a.ageLabel ?? '', a.textAr, a.ageFromMonths, a.ageToMonths, a.notes ?? '', a.textEn ?? '']);
      }
    }
    const base = template ? 'portage-activities-template' : 'portage-activities';
    return format === 'xlsx'
      ? { data: writeXlsxTable(rows), type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: `${base}.xlsx` }
      : { data: Buffer.from(toCsv(rows), 'utf8'), type: 'text/csv; charset=utf-8', name: `${base}.csv` };
  }

  async isEmpty(): Promise<boolean> {
    return !(await this.db.one('SELECT 1 FROM portage_activities WHERE deleted_at IS NULL LIMIT 1'));
  }
}
