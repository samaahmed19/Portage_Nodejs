-- Phase 8: the activity book keeps versions; skill acquisition moves out of the assessment record;
-- reassessments continue from the previous one; a specialist may skip an age stage; plan activities
-- carry an explanation for the family. Nothing existing is deleted or rewritten.

-- 1. Book versions: every import or restore keeps the whole book as it stood afterwards. The first
--    version is the default book (portage.csv), which the owner can restore at any time.
CREATE TABLE catalog_versions (
  id              uuid PRIMARY KEY,
  kind            text NOT NULL CHECK (kind IN ('seed', 'import', 'restore', 'baseline')),
  label           text NOT NULL CHECK (length(label) <= 120),
  rows            jsonb NOT NULL CHECK (jsonb_typeof(rows) = 'array'),
  activity_count  integer NOT NULL CHECK (activity_count >= 0),
  is_default      boolean NOT NULL DEFAULT false,
  created_by      uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX catalog_versions_one_default ON catalog_versions (is_default) WHERE is_default;
CREATE INDEX catalog_versions_created ON catalog_versions (created_at DESC);

-- An installation that already has a book: keep it as the default version.
INSERT INTO catalog_versions (id, kind, label, rows, activity_count, is_default)
SELECT gen_random_uuid(), 'baseline', 'book before phase 8',
       jsonb_agg(jsonb_build_object(
         'domainId', a.domain_id, 'itemNo', a.item_no, 'ageLabel', a.age_label,
         'ageFromMonths', a.age_from_months, 'ageToMonths', a.age_to_months,
         'textAr', a.text_ar, 'textEn', a.text_en, 'notes', a.notes) ORDER BY a.domain_id, a.item_no),
       count(*), true
  FROM portage_activities a
 WHERE a.deleted_at IS NULL
HAVING count(*) > 0;

-- 2. Skill acquisition, confirmed by the specialist in the follow-up (error report / weekly plan).
--    It no longer touches the assessment: assessment results change only through a new assessment.
CREATE TABLE skill_acquisitions (
  assessment_item_id  uuid PRIMARY KEY REFERENCES assessment_items (id) ON DELETE CASCADE,
  center_id           uuid NOT NULL,
  child_id            uuid NOT NULL,
  domain_id           text NOT NULL REFERENCES portage_domains (id),
  item_no             integer NOT NULL,
  plan_id             uuid REFERENCES weekly_plans (id) ON DELETE SET NULL,
  acquired_by         uuid REFERENCES users (id) ON DELETE SET NULL,
  acquired_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT skill_acquisitions_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE
);
CREATE INDEX skill_acquisitions_child ON skill_acquisitions (center_id, child_id, domain_id, item_no);

-- Existing confirmations are copied; the old columns on assessment_items stay as they were (no data lost)
-- and are no longer read or written.
INSERT INTO skill_acquisitions (assessment_item_id, center_id, child_id, domain_id, item_no, plan_id, acquired_by, acquired_at)
SELECT i.id, a.center_id, a.child_id, i.domain_id, i.item_no, i.mastered_plan_id, i.mastered_by, i.mastered_at
  FROM assessment_items i JOIN assessments a ON a.id = i.assessment_id
 WHERE i.mastered_at IS NOT NULL;

COMMENT ON COLUMN assessment_items.mastered_at IS 'Deprecated in phase 8: see skill_acquisitions.';

-- 3. Reassessment and skipped age stages, on the frozen items of an assessment.
ALTER TABLE assessment_items
  -- The specialist judged the child already succeeds at this age stage: recorded as a pass, flagged.
  ADD COLUMN skipped       boolean NOT NULL DEFAULT false,
  -- A pass brought over from the previous assessment (not re-asked); the specialist can still change it.
  ADD COLUMN carried_from  uuid REFERENCES assessments (id) ON DELETE SET NULL,
  -- The same activity in the previous assessment, for the comparison: pass, fail, or fail then acquired.
  ADD COLUMN prev_result   text CHECK (prev_result IN ('pass', 'fail', 'acquired')),
  ADD CONSTRAINT assessment_items_skipped_is_pass CHECK (NOT skipped OR coalesce(result = 'pass', false));

-- 4. Each plan activity carries an explanation for the family (from the book's notes, or the specialist's words).
ALTER TABLE weekly_plan_items
  ADD COLUMN explanation text CHECK (explanation IS NULL OR length(explanation) <= 1000);
