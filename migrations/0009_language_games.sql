-- Phase 9: interactive language games written with generative AI (Portage language domain, three to six years).
-- A game belongs to one activity of one weekly plan. The AI writes a draft; the child's specialist edits and
-- approves it; only approved games reach the child account. Playing never changes the assessment or the
-- specialist's verification: attempts are kept on their own, for the follow-up.

CREATE TABLE language_games (
  id              uuid PRIMARY KEY,
  center_id       uuid NOT NULL,
  child_id        uuid NOT NULL,
  plan_id         uuid NOT NULL,
  plan_item_id    uuid NOT NULL REFERENCES weekly_plan_items (id) ON DELETE CASCADE,
  item_no         integer NOT NULL,
  game_type       text NOT NULL CHECK (game_type IN ('picture_choice', 'story_questions', 'sequence', 'follow_steps', 'say_it', 'yes_no')),
  content         jsonb NOT NULL,
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'archived')),
  -- Where the words came from: the model, the prompt version, and whether a person edited them since.
  source_model    text NOT NULL,
  prompt_version  text NOT NULL,
  edited          boolean NOT NULL DEFAULT false,
  created_by      uuid NOT NULL REFERENCES users (id),
  approved_by     uuid REFERENCES users (id),
  approved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT language_games_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE,
  CONSTRAINT language_games_plan_fk FOREIGN KEY (center_id, plan_id) REFERENCES weekly_plans (center_id, id) ON DELETE CASCADE,
  CONSTRAINT language_games_center_id_id_key UNIQUE (center_id, id),
  CONSTRAINT language_games_approved CHECK (status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE INDEX language_games_center_plan ON language_games (center_id, plan_id, created_at DESC);
CREATE INDEX language_games_center_day ON language_games (center_id, created_at);
-- At most one approved game per plan activity (a new approval archives the previous one).
CREATE UNIQUE INDEX language_games_one_approved ON language_games (plan_item_id) WHERE status = 'approved';

CREATE TABLE language_game_attempts (
  id            uuid PRIMARY KEY,
  center_id     uuid NOT NULL,
  game_id       uuid NOT NULL,
  child_id      uuid NOT NULL,
  total         integer NOT NULL CHECK (total BETWEEN 1 AND 20),
  correct       integer NOT NULL CHECK (correct BETWEEN 0 AND total),
  duration_sec  integer NOT NULL CHECK (duration_sec BETWEEN 0 AND 3600),
  played_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT language_game_attempts_game_fk FOREIGN KEY (center_id, game_id) REFERENCES language_games (center_id, id) ON DELETE CASCADE,
  CONSTRAINT language_game_attempts_child_fk FOREIGN KEY (center_id, child_id) REFERENCES users (center_id, id) ON DELETE CASCADE
);

CREATE INDEX language_game_attempts_game ON language_game_attempts (center_id, game_id, played_at DESC);

-- The child account is told when a game is ready.
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('plan_created', 'home_marked', 'item_mastered', 'session_moved', 'session_cancelled', 'game_ready'));
