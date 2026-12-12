-- Phase 9b: AI-written "how to practise" guides for every Portage activity from birth to three years.
-- One guide per activity of the book (matched by domain, number and text, so a re-import keeps guides that
-- still match). Each center approves (and may edit) a guide for itself; families see approved guides only.

CREATE TABLE activity_guides (
  id              uuid PRIMARY KEY,
  guide_key       text NOT NULL,
  domain_id       text NOT NULL REFERENCES portage_domains (id),
  item_no         integer NOT NULL,
  activity_text   text NOT NULL,
  content         jsonb NOT NULL,
  status          text NOT NULL DEFAULT 'current' CHECK (status IN ('current', 'replaced')),
  source_model    text NOT NULL,
  prompt_version  text NOT NULL,
  created_by      uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- One current guide per activity; older ones stay as 'replaced' (a center's approved copy keeps its own text).
CREATE UNIQUE INDEX activity_guides_one_current ON activity_guides (guide_key) WHERE status = 'current';
CREATE INDEX activity_guides_day ON activity_guides (created_at);

CREATE TABLE center_guides (
  center_id    uuid NOT NULL REFERENCES centers (id) ON DELETE CASCADE,
  guide_id     uuid NOT NULL REFERENCES activity_guides (id) ON DELETE CASCADE,
  guide_key    text NOT NULL,
  -- The text the center approved (the AI's draft, or the specialist's edit of it).
  content      jsonb NOT NULL,
  edited       boolean NOT NULL DEFAULT false,
  approved_by  uuid NOT NULL,
  approved_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (center_id, guide_key),
  CONSTRAINT center_guides_approver_fk FOREIGN KEY (center_id, approved_by) REFERENCES users (center_id, id)
);

-- Background generation runs (one at a time); a restart marks a running one as stopped.
CREATE TABLE guide_jobs (
  id            uuid PRIMARY KEY,
  requested_by  uuid REFERENCES users (id) ON DELETE SET NULL,
  center_id     uuid REFERENCES centers (id) ON DELETE SET NULL,
  domain_id     text REFERENCES portage_domains (id),
  status        text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'stopped', 'failed')),
  total         integer NOT NULL DEFAULT 0,
  done          integer NOT NULL DEFAULT 0,
  failed        integer NOT NULL DEFAULT 0,
  last_error    text,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);

CREATE UNIQUE INDEX guide_jobs_one_running ON guide_jobs ((true)) WHERE status = 'running';
