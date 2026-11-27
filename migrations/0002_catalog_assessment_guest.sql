-- 0002_catalog_assessment_guest: Portage activity catalog, assessments, guest (read-only explore) accounts.

-- Guest accounts explore a showcase center read-only.
ALTER TABLE users ADD COLUMN is_guest boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD CONSTRAINT users_guest_not_admin CHECK (NOT is_guest OR (NOT is_admin AND role = 'specialist'));

-- ---------------------------------------------------------------- catalog
-- The catalog is shared by every center (documented exception to the tenant rule: it holds no center data).

CREATE TABLE portage_domains (
  id             text PRIMARY KEY CHECK (id ~ '^[a-z_]{2,30}$'),
  name_ar        text NOT NULL,
  name_en        text NOT NULL,
  sort_order     integer NOT NULL DEFAULT 0,
  -- Domains that take part in the assessment (infant stimulation is off by default).
  in_assessment  boolean NOT NULL DEFAULT true,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

INSERT INTO portage_domains (id, name_ar, name_en, sort_order, in_assessment) VALUES
  ('infant',    'نمو الرضيع',         'Infant stimulation', 0, false),
  ('social',    'التنشئة الاجتماعية', 'Socialization',      1, true),
  ('language',  'النمو اللغوي',       'Language',           2, true),
  ('self_help', 'مساعدة الذات',       'Self-help',          3, true),
  ('cognitive', 'النمو المعرفي',      'Cognitive',          4, true),
  ('motor',     'النمو الحركي',       'Motor',              5, true);

CREATE TABLE portage_activities (
  id               uuid PRIMARY KEY,
  domain_id        text NOT NULL REFERENCES portage_domains (id),
  -- The number inside the domain (the book's order); the assessment follows it.
  item_no          integer NOT NULL CHECK (item_no > 0),
  -- Age as written in the source ("صفر - 1"), and its numeric range in months.
  age_label        text,
  age_from_months  integer NOT NULL CHECK (age_from_months BETWEEN 0 AND 216),
  age_to_months    integer NOT NULL CHECK (age_to_months BETWEEN 0 AND 216),
  text_ar          text NOT NULL CHECK (length(btrim(text_ar)) BETWEEN 1 AND 1000),
  text_en          text,
  notes            text,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CONSTRAINT activities_age_range CHECK (age_to_months >= age_from_months)
);

CREATE UNIQUE INDEX portage_activities_domain_no ON portage_activities (domain_id, item_no) WHERE deleted_at IS NULL;
CREATE INDEX portage_activities_age ON portage_activities (domain_id, age_from_months) WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------- assessments

CREATE TABLE assessments (
  id                      uuid PRIMARY KEY,
  center_id               uuid NOT NULL,
  child_id                uuid NOT NULL,
  started_by              uuid NOT NULL REFERENCES users (id),
  status                  text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
  child_age_months        integer NOT NULL,
  -- Activities included: age_from_months <= child age AND age_from_months < max_age_months.
  max_age_months          integer NOT NULL,
  -- Consecutive failures that stop a domain (10 by the Portage rule used by the center).
  stop_after_fails        integer NOT NULL DEFAULT 10 CHECK (stop_after_fails BETWEEN 1 AND 100),
  started_at              timestamptz NOT NULL DEFAULT now(),
  completed_at            timestamptz,
  completed_by            uuid,
  cancelled_at            timestamptz,
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessments_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE,
  CONSTRAINT assessments_center_id_id_key UNIQUE (center_id, id)
);

CREATE INDEX assessments_center_child ON assessments (center_id, child_id, started_at DESC);
-- One open assessment per child.
CREATE UNIQUE INDEX assessments_one_open_per_child ON assessments (child_id) WHERE status = 'in_progress';

CREATE TABLE assessment_domains (
  assessment_id       uuid NOT NULL REFERENCES assessments (id) ON DELETE CASCADE,
  domain_id           text NOT NULL REFERENCES portage_domains (id),
  sort_order          integer NOT NULL DEFAULT 0,
  -- pending: nothing answered · in_progress · stopped: hit the consecutive-failure limit · completed: every item answered
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'stopped', 'completed')),
  total_items         integer NOT NULL DEFAULT 0,
  passed              integer NOT NULL DEFAULT 0,
  failed              integer NOT NULL DEFAULT 0,
  consecutive_fails   integer NOT NULL DEFAULT 0,
  stopped_at_position integer,
  finished_at         timestamptz,
  PRIMARY KEY (assessment_id, domain_id)
);

-- A frozen copy of the activities at the start: later catalog edits never change a running assessment.
CREATE TABLE assessment_items (
  id               uuid PRIMARY KEY,
  assessment_id    uuid NOT NULL REFERENCES assessments (id) ON DELETE CASCADE,
  domain_id        text NOT NULL REFERENCES portage_domains (id),
  position         integer NOT NULL CHECK (position > 0),
  activity_id      uuid REFERENCES portage_activities (id) ON DELETE SET NULL,
  item_no          integer NOT NULL,
  age_label        text,
  age_from_months  integer NOT NULL,
  age_to_months    integer NOT NULL,
  text_ar          text NOT NULL,
  text_en          text,
  result           text CHECK (result IN ('pass', 'fail')),
  answered_at      timestamptz,
  answered_by      uuid,
  UNIQUE (assessment_id, domain_id, position)
);

CREATE INDEX assessment_items_failed ON assessment_items (assessment_id, domain_id) WHERE result = 'fail';
