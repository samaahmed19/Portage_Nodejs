-- Feature 3: errors report -> weekly home plan.
-- The specialist picks, from the activities the child failed in a finished assessment, the ones the family
-- trains on at home this week. Items are a copy of the assessment item (text, number, domain), so the plan
-- never changes when the catalog does. One active plan per child; a new plan archives the previous one.

CREATE TABLE weekly_plans (
  id             uuid PRIMARY KEY,
  center_id      uuid NOT NULL,
  child_id       uuid NOT NULL,
  assessment_id  uuid NOT NULL,
  created_by     uuid NOT NULL REFERENCES users (id),
  week_start     date NOT NULL DEFAULT current_date,
  notes          text CHECK (notes IS NULL OR length(notes) <= 2000),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  archived_at    timestamptz,
  CONSTRAINT weekly_plans_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE,
  CONSTRAINT weekly_plans_assessment_fk FOREIGN KEY (center_id, assessment_id) REFERENCES assessments (center_id, id) ON DELETE CASCADE,
  CONSTRAINT weekly_plans_center_id_id_key UNIQUE (center_id, id)
);

CREATE INDEX weekly_plans_center_child ON weekly_plans (center_id, child_id, created_at DESC);
CREATE UNIQUE INDEX weekly_plans_one_active_per_child ON weekly_plans (child_id) WHERE status = 'active';

CREATE TABLE weekly_plan_items (
  id                  uuid PRIMARY KEY,
  plan_id             uuid NOT NULL REFERENCES weekly_plans (id) ON DELETE CASCADE,
  assessment_item_id  uuid NOT NULL REFERENCES assessment_items (id) ON DELETE CASCADE,
  domain_id           text NOT NULL REFERENCES portage_domains (id),
  position            integer NOT NULL CHECK (position > 0),
  item_no             integer NOT NULL,
  age_label           text,
  text_ar             text NOT NULL,
  text_en             text,
  UNIQUE (plan_id, assessment_item_id),
  UNIQUE (plan_id, position)
);

CREATE INDEX weekly_plan_items_plan ON weekly_plan_items (plan_id, position);
