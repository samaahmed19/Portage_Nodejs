-- Phase 6 (from CS Gawda's alerts bell): in-app notifications.
-- Written in the same transaction as the event (a plan sent, an activity marked at home, a mastery confirmed,
-- a session moved or cancelled). The text is NOT stored: `kind` + `data` are turned into words by the app in
-- the reader's language. Repeated events of the same kind on the same thing, while unread, are merged
-- (`count` goes up) so a guardian ticking five activities sends one notification, not five.

CREATE TABLE notifications (
  id          uuid PRIMARY KEY,
  center_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('plan_created', 'home_marked', 'item_mastered', 'session_moved', 'session_cancelled')),
  entity      text NOT NULL,
  entity_id   uuid NOT NULL,
  child_id    uuid,
  data        jsonb NOT NULL DEFAULT '{}'::jsonb,
  count       integer NOT NULL DEFAULT 1 CHECK (count > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz,
  CONSTRAINT notifications_user_fk FOREIGN KEY (center_id, user_id) REFERENCES users (center_id, id) ON DELETE CASCADE
);

CREATE INDEX notifications_user_time ON notifications (center_id, user_id, updated_at DESC);
-- At most one unread notification per (recipient, kind, thing): the merge target.
CREATE UNIQUE INDEX notifications_one_unread ON notifications (user_id, kind, entity_id) WHERE read_at IS NULL;

-- Search and the activity log read these often.
CREATE INDEX audit_logs_center_actor_time_idx ON audit_logs (center_id, actor_id, created_at DESC);
