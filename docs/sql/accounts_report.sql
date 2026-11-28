-- Smart Portage: read-only accounts report (PostgreSQL). Changes nothing: run inside a READ ONLY transaction.
--   psql "$DATABASE_URL" -f docs/sql/accounts_report.sql
BEGIN TRANSACTION READ ONLY;

-- 1) Every account with its role, center, flags and status (no password data)
SELECT u.username, u.display_name, u.role, c.code AS center, u.is_admin, u.is_main_admin, u.is_hidden, u.is_guest,
       u.status, u.uses_default_password, u.locked_until, u.last_login_at, u.deleted_at IS NOT NULL AS deleted
  FROM users u LEFT JOIN centers c ON c.id = u.center_id
 ORDER BY c.code NULLS FIRST, u.role, u.username;

-- 2) Count per center and role
SELECT coalesce(c.code, '(platform)') AS center, u.role, count(*) AS accounts,
       count(*) FILTER (WHERE u.status = 'active' AND u.deleted_at IS NULL) AS active
  FROM users u LEFT JOIN centers c ON c.id = u.center_id
 GROUP BY 1, 2 ORDER BY 1, 2;

-- 3) Children with their specialist and assessments
SELECT c.code AS center, ch.full_name, cu.username AS child_username, su.display_name AS specialist,
       (SELECT count(*) FROM assessments a WHERE a.child_id = ch.user_id AND a.status <> 'cancelled') AS assessments,
       (SELECT count(*) FROM assessments a WHERE a.child_id = ch.user_id AND a.status = 'in_progress') AS open_assessments
  FROM children ch
  JOIN users cu ON cu.id = ch.user_id
  JOIN users su ON su.id = ch.specialist_id
  JOIN centers c ON c.id = ch.center_id
 ORDER BY c.code, su.display_name, ch.full_name;

-- 4) Accounts still on the default child password, and active sessions per account
SELECT u.username, u.display_name, c.code AS center FROM users u LEFT JOIN centers c ON c.id = u.center_id
 WHERE u.uses_default_password AND u.deleted_at IS NULL ORDER BY c.code, u.username;
SELECT u.username, count(s.*) AS active_sessions
  FROM users u JOIN user_sessions s ON s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > now()
 GROUP BY u.username ORDER BY active_sessions DESC, u.username;

ROLLBACK;
