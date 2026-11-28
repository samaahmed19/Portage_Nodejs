-- Feature 4: following the weekly plan.
-- During the week the guardian (child account) marks each activity as done or not done at home.
-- In the next session the specialist re-tests the activities; an activity the specialist confirms as
-- mastered leaves the errors list: the assessment item keeps result 'fail' (the stop rule and the
-- history of the session stay true) and gains mastered_at, which the assessment screens show as a check.

ALTER TABLE weekly_plan_items
  ADD COLUMN home_status      text CHECK (home_status IN ('done', 'not_done')),
  ADD COLUMN home_marked_at   timestamptz,
  ADD COLUMN home_marked_by   uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN check_result     text CHECK (check_result IN ('mastered', 'not_yet')),
  ADD COLUMN checked_at       timestamptz,
  ADD COLUMN checked_by       uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD CONSTRAINT weekly_plan_items_home_consistent CHECK ((home_status IS NULL) = (home_marked_at IS NULL)),
  ADD CONSTRAINT weekly_plan_items_check_consistent CHECK ((check_result IS NULL) = (checked_at IS NULL));

ALTER TABLE assessment_items
  ADD COLUMN mastered_at       timestamptz,
  ADD COLUMN mastered_by       uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN mastered_plan_id  uuid REFERENCES weekly_plans (id) ON DELETE SET NULL,
  -- Only an activity the child failed can later be confirmed as mastered.
  ADD CONSTRAINT assessment_items_mastered_needs_fail CHECK (mastered_at IS NULL OR result = 'fail');

CREATE INDEX assessment_items_mastered ON assessment_items (assessment_id) WHERE mastered_at IS NOT NULL;
