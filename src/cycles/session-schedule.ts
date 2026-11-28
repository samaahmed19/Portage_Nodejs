import { DbService, Queryable } from '../database/db.service';
import { uuidv7 } from '../common/text/ids';
import { CYCLE_WEEKS, addDays, cycleSessions } from '../common/portage/cycle-rules';

/**
 * Feature 5: creates the weekly sessions of the cycle that a finished assessment opens (8 by default).
 * The first session is one week after the assessment, at the same time of day; the 8th is the day the next
 * assessment is due. Does nothing when the assessment already has sessions.
 */
export async function generateCycleSessions(
  db: DbService,
  assessmentId: string,
  tx: Queryable,
  opts: { firstAt?: Date; weeks?: number } = {},
): Promise<number> {
  const a = await db.one<{ center_id: string; child_id: string; completed_at: Date | null; specialist_id: string }>(
    `SELECT a.center_id, a.child_id, a.completed_at, ch.specialist_id
       FROM assessments a JOIN children ch ON ch.user_id = a.child_id
      WHERE a.id = $1 AND a.status = 'completed'`,
    [assessmentId],
    tx,
  );
  if (!a || !a.completed_at) return 0;
  if (await db.one('SELECT 1 FROM therapy_sessions WHERE assessment_id = $1', [assessmentId], tx)) return 0;
  const dates = cycleSessions(opts.firstAt ?? addDays(new Date(a.completed_at), 7), opts.weeks ?? CYCLE_WEEKS);
  let n = 0;
  for (const at of dates) {
    await db.exec(
      `INSERT INTO therapy_sessions (id, center_id, child_id, assessment_id, specialist_id, session_no, scheduled_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [uuidv7(), a.center_id, a.child_id, assessmentId, a.specialist_id, ++n, at],
      tx,
    );
  }
  return n;
}
