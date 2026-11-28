-- Feature 5: the two-month cycle, weekly sessions, start locks and the dashboard.
-- A child is assessed on entry and then every 8 weeks; between two assessments there is one session a week
-- (8 sessions; the 8th is the day the next assessment is due). Sessions are generated when an assessment is
-- finished and can be moved, marked done / missed / cancelled, and annotated.

CREATE TABLE therapy_sessions (
  id              uuid PRIMARY KEY,
  center_id       uuid NOT NULL,
  child_id        uuid NOT NULL,
  assessment_id   uuid NOT NULL,
  specialist_id   uuid NOT NULL,
  session_no      integer NOT NULL CHECK (session_no BETWEEN 1 AND 26),
  scheduled_at    timestamptz NOT NULL,
  duration_min    integer NOT NULL DEFAULT 45 CHECK (duration_min BETWEEN 10 AND 240),
  status          text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'done', 'missed', 'cancelled')),
  notes           text CHECK (notes IS NULL OR length(notes) <= 2000),
  marked_at       timestamptz,
  marked_by       uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT therapy_sessions_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE,
  CONSTRAINT therapy_sessions_specialist_fk FOREIGN KEY (center_id, specialist_id) REFERENCES users (center_id, id),
  CONSTRAINT therapy_sessions_assessment_fk FOREIGN KEY (center_id, assessment_id) REFERENCES assessments (center_id, id) ON DELETE CASCADE,
  CONSTRAINT therapy_sessions_marked CHECK ((status = 'scheduled') = (marked_at IS NULL)),
  UNIQUE (assessment_id, session_no)
);

CREATE INDEX therapy_sessions_center_time ON therapy_sessions (center_id, scheduled_at);
CREATE INDEX therapy_sessions_specialist_time ON therapy_sessions (center_id, specialist_id, scheduled_at);
CREATE INDEX therapy_sessions_child ON therapy_sessions (center_id, child_id, scheduled_at);

-- An assessment started before its due day (only center admins / the platform owner) keeps the reason.
ALTER TABLE assessments ADD COLUMN early_reason text CHECK (early_reason IS NULL OR length(early_reason) <= 500);

-- Each account's own dashboard: the order of its cards and the ones it hides (follows the account to any device).
ALTER TABLE users ADD COLUMN dashboard_layout jsonb NOT NULL DEFAULT '{}'::jsonb;
