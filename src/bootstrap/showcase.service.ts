import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DbService } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { AssessmentsService } from '../assessments/assessments.service';
import { uuidv7 } from '../common/text/ids';
import { generateCycleSessions } from '../cycles/session-schedule';

const SHOWCASE_CODE = 'showcase';
const GUEST_USERNAME = 'guest';

const DEMO_CHILDREN = [
  { username: 'demo-yassin', name: 'ياسين أحمد', ageMonths: 34, gender: 'male', guardian: 'منى سعيد', relation: 'الأم', assessment: 'completed' },
  { username: 'demo-malak', name: 'ملك محمود', ageMonths: 22, gender: 'female', guardian: 'محمود علي', relation: 'الأب', assessment: 'in_progress' },
  { username: 'demo-adam', name: 'آدم خالد', ageMonths: 11, gender: 'male', guardian: 'سارة حسن', relation: 'الأم', assessment: 'none' },
] as const;

/**
 * The showcase center behind "Explore as guest": a guest specialist following three sample children,
 * with one finished and one running assessment. Guests are read-only (enforced in AuthGuard). Every
 * account here has a random password nobody knows, so nobody can sign in to change the sample data.
 */
@Injectable()
export class ShowcaseService {
  private readonly logger = new Logger('Showcase');
  private ensuring: Promise<string> | null = null;

  constructor(
    private readonly db: DbService,
    private readonly accounts: AccountsService,
    private readonly assessments: AssessmentsService,
  ) {}

  /** Returns the guest user id, creating the showcase the first time (safe to call concurrently). */
  ensure(): Promise<string> {
    this.ensuring ??= this.build().finally(() => {
      this.ensuring = null;
    });
    return this.ensuring;
  }

  private secret(): string {
    return randomBytes(24).toString('base64url');
  }

  private async build(): Promise<string> {
    let center = await this.db.one<{ id: string }>('SELECT id FROM centers WHERE code = $1', [SHOWCASE_CODE]);
    if (!center) {
      const id = uuidv7();
      await this.db.exec("INSERT INTO centers (id, name, code) VALUES ($1, 'مركز الاستكشاف', $2)", [id, SHOWCASE_CODE]);
      center = { id };
    }
    let guest = await this.db.one<{ id: string }>('SELECT id FROM users WHERE username = $1', [GUEST_USERNAME]);
    if (!guest) {
      const id = await this.db.tx(async (tx) => {
        const uid = await this.accounts.createUser(
          { centerId: center!.id, role: 'specialist', username: GUEST_USERNAME, displayName: 'زائر', password: this.secret() },
          tx,
        );
        await this.db.exec('UPDATE users SET is_guest = true WHERE id = $1', [uid], tx);
        return uid;
      });
      guest = { id };
    }

    for (const c of DEMO_CHILDREN) {
      let child = await this.db.one<{ id: string }>('SELECT id FROM users WHERE username = $1', [c.username]);
      if (!child) {
        const id = await this.db.tx(async (tx) => {
          const uid = await this.accounts.createUser(
            { centerId: center!.id, role: 'child', username: c.username, displayName: c.name, password: this.secret(), createdBy: guest!.id },
            tx,
          );
          const birth = new Date();
          birth.setMonth(birth.getMonth() - c.ageMonths);
          await this.db.exec(
            `INSERT INTO children (user_id, center_id, specialist_id, full_name, age_months_at_entry, birth_date, gender,
                                   guardian_name, guardian_relation, profile_completed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())`,
            [uid, center!.id, guest!.id, c.name, c.ageMonths, birth.toISOString().slice(0, 10), c.gender, c.guardian, c.relation],
            tx,
          );
          await this.accounts.addContact(uid, center!.id, { kind: 'phone', value: '01000000000', label: c.relation, isPrimary: true }, tx);
          return uid;
        });
        child = { id };
      }
      // Sample assessments appear once the activities have been imported.
      if (c.assessment !== 'none') {
        const has = await this.db.one('SELECT 1 FROM assessments WHERE child_id = $1', [child.id]);
        const catalog = await this.db.one('SELECT 1 FROM portage_activities WHERE deleted_at IS NULL LIMIT 1');
        if (!has && catalog) {
          await this.assessments.seedDemo(child.id, guest.id, c.assessment === 'completed').catch((e: Error) => {
            this.logger.warn(`Sample assessment skipped: ${e.message}`);
          });
        }
        if (c.assessment === 'completed') {
          await this.samplePlan(child.id, center!.id, guest.id);
          await this.sampleCycle(child.id);
        }
      }
    }
    return guest.id;
  }

  /**
   * Feature 5 sample: the finished sample assessment is moved three weeks back and its cycle gets its sessions,
   * the first two done and the third missed, so guests see a running cycle, attendance and the dashboard.
   */
  private async sampleCycle(childId: string): Promise<void> {
    const a = await this.db.one<{ id: string }>("SELECT id FROM assessments WHERE child_id = $1 AND status = 'completed' ORDER BY completed_at DESC LIMIT 1", [childId]);
    if (!a || (await this.db.one('SELECT 1 FROM therapy_sessions WHERE assessment_id = $1', [a.id]))) return;
    await this.db.tx(async (tx) => {
      await this.db.exec(
        "UPDATE assessments SET started_at = started_at - interval '22 days', completed_at = completed_at - interval '22 days' WHERE id = $1",
        [a.id],
        tx,
      );
      await generateCycleSessions(this.db, a.id, tx);
      await this.db.exec(
        `UPDATE therapy_sessions
            SET status = CASE session_no WHEN 3 THEN 'missed' ELSE 'done' END, marked_at = scheduled_at
          WHERE assessment_id = $1 AND session_no <= 3`,
        [a.id],
        tx,
      );
    });
  }

  /** A sample weekly plan for the finished sample assessment: two activities of the first domain, one of the next. */
  private async samplePlan(childId: string, centerId: string, createdBy: string): Promise<void> {
    if (await this.db.one('SELECT 1 FROM weekly_plans WHERE child_id = $1', [childId])) return;
    const a = await this.db.one<{ id: string }>("SELECT id FROM assessments WHERE child_id = $1 AND status = 'completed' ORDER BY started_at DESC LIMIT 1", [childId]);
    if (!a) return;
    const fails = await this.db.many<{ id: string; domain_id: string; item_no: number; age_label: string | null; text_ar: string; text_en: string | null }>(
      `SELECT i.id, i.domain_id, i.item_no, i.age_label, i.text_ar, i.text_en
         FROM assessment_items i JOIN assessment_domains ad ON ad.assessment_id = i.assessment_id AND ad.domain_id = i.domain_id
        WHERE i.assessment_id = $1 AND i.result = 'fail' ORDER BY ad.sort_order, i.position`,
      [a.id],
    );
    const domains = [...new Set(fails.map((f) => f.domain_id))].slice(0, 2);
    const picked = [...fails.filter((f) => f.domain_id === domains[0]).slice(0, 2), ...fails.filter((f) => f.domain_id === domains[1]).slice(0, 1)];
    if (picked.length === 0) return;
    await this.db.tx(async (tx) => {
      const planId = uuidv7();
      await this.db.exec(
        'INSERT INTO weekly_plans (id, center_id, child_id, assessment_id, created_by) VALUES ($1, $2, $3, $4, $5)',
        [planId, centerId, childId, a.id, createdBy],
        tx,
      );
      // Feature 4 sample follow-up: the first activity was done at home and confirmed as mastered, the
      // second was done at home and waits for the re-test, the third was not done.
      const home: (string | null)[] = ['done', 'done', 'not_done'];
      let pos = 0;
      for (const f of picked) {
        const status = home[pos] ?? null;
        const mastered = pos === 0;
        await this.db.exec(
          `INSERT INTO weekly_plan_items (id, plan_id, assessment_item_id, domain_id, position, item_no, age_label, text_ar, text_en,
                                          home_status, home_marked_at, home_marked_by, check_result, checked_at, checked_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CASE WHEN $10::text IS NULL THEN NULL ELSE now() END, $11,
                   $12, CASE WHEN $12::text IS NULL THEN NULL ELSE now() END, $13)`,
          [uuidv7(), planId, f.id, f.domain_id, ++pos, f.item_no, f.age_label, f.text_ar, f.text_en,
           status, status ? childId : null, mastered ? 'mastered' : null, mastered ? createdBy : null],
          tx,
        );
        if (mastered) {
          await this.db.exec(
            `INSERT INTO skill_acquisitions (assessment_item_id, center_id, child_id, domain_id, item_no, plan_id, acquired_by)
             SELECT $1, a.center_id, a.child_id, $4, $5, $3, $2 FROM assessments a WHERE a.id = (SELECT assessment_id FROM assessment_items WHERE id = $1)
             ON CONFLICT (assessment_item_id) DO NOTHING`,
            [f.id, createdBy, planId, f.domain_id, f.item_no],
            tx,
          );
        }
      }
    });
  }
}
