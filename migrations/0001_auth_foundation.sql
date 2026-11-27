-- 0001_auth_foundation: centers (tenants), users, children, contacts, sessions, audit log.
-- Applied once, inside a transaction, by src/database/migrator.ts. Never edit after merge.

CREATE TABLE centers (
  id            uuid PRIMARY KEY,
  name          text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  code          text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  phone         text,
  address       text,
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE TABLE users (
  id                     uuid PRIMARY KEY,
  center_id              uuid REFERENCES centers(id),
  role                   text NOT NULL CHECK (role IN ('platform_owner', 'center_admin', 'specialist', 'child')),
  -- Admin rights inside the center: always true for center_admin, granted/revoked for specialists.
  is_admin               boolean NOT NULL DEFAULT false,
  -- The center's main admin account: cannot lose admin rights or be deleted by other admins.
  is_main_admin          boolean NOT NULL DEFAULT false,
  -- Hidden accounts (platform owner, per-center backup admin) never appear in lists or counts.
  is_hidden              boolean NOT NULL DEFAULT false,
  username               text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,39}$'),
  display_name           text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
  password_hash          text NOT NULL,
  uses_default_password  boolean NOT NULL DEFAULT false,
  status                 text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  locale                 text NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  theme                  text NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  photo_path             text,
  photo_version          integer NOT NULL DEFAULT 0,
  sessions_valid_after   timestamptz,
  failed_logins          integer NOT NULL DEFAULT 0,
  locked_until           timestamptz,
  last_login_at          timestamptz,
  created_by             uuid,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  deleted_at             timestamptz,
  CONSTRAINT users_center_by_role CHECK (
    (role = 'platform_owner' AND center_id IS NULL) OR (role <> 'platform_owner' AND center_id IS NOT NULL)
  ),
  CONSTRAINT users_admin_flags CHECK (
    (role = 'center_admin' AND is_admin) OR role <> 'center_admin'
  ),
  CONSTRAINT users_child_not_admin CHECK (role <> 'child' OR (NOT is_admin AND NOT is_main_admin)),
  CONSTRAINT users_main_admin_is_admin CHECK (NOT is_main_admin OR is_admin),
  -- Target of tenant-scoped composite foreign keys.
  CONSTRAINT users_center_id_id_key UNIQUE (center_id, id)
);

CREATE INDEX users_center_role_idx ON users (center_id, role) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX users_one_main_admin_per_center ON users (center_id) WHERE is_main_admin AND deleted_at IS NULL;

CREATE TABLE children (
  user_id               uuid PRIMARY KEY,
  center_id             uuid NOT NULL,
  -- A child is followed by exactly one specialist; a specialist follows many children.
  specialist_id         uuid NOT NULL,
  full_name             text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  name_en               text,
  birth_date            date,
  age_months_at_entry   integer NOT NULL CHECK (age_months_at_entry BETWEEN 0 AND 216),
  gender                text CHECK (gender IN ('male', 'female')),
  guardian_name         text,
  guardian_relation     text,
  address               text,
  notes                 text,
  profile_completed_at  timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT children_user_fk FOREIGN KEY (center_id, user_id) REFERENCES users (center_id, id) ON DELETE CASCADE,
  CONSTRAINT children_specialist_fk FOREIGN KEY (center_id, specialist_id) REFERENCES users (center_id, id)
);

CREATE INDEX children_center_specialist_idx ON children (center_id, specialist_id);

CREATE TABLE user_contacts (
  id             uuid PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  center_id      uuid REFERENCES centers (id),
  kind           text NOT NULL CHECK (kind IN ('phone', 'email', 'whatsapp', 'facebook', 'instagram', 'telegram', 'website', 'other')),
  value          text NOT NULL CHECK (length(btrim(value)) BETWEEN 1 AND 200),
  normalized     text NOT NULL,
  label          text,
  is_primary     boolean NOT NULL DEFAULT false,
  -- Phones and emails can sign in once they are unique on the whole platform
  -- (and, for children, once the profile is complete).
  login_enabled  boolean NOT NULL DEFAULT false,
  sort_order     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contacts_login_kinds CHECK (NOT login_enabled OR kind IN ('phone', 'email'))
);

CREATE INDEX user_contacts_user_idx ON user_contacts (user_id);
CREATE UNIQUE INDEX user_contacts_login_unique ON user_contacts (normalized) WHERE login_enabled;
CREATE INDEX user_contacts_normalized_idx ON user_contacts (normalized);

CREATE TABLE user_sessions (
  id             uuid PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  center_id      uuid REFERENCES centers (id),
  device_id      text NOT NULL,
  device_name    text,
  platform       text,
  ip             text,
  user_agent     text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  revoked_at     timestamptz,
  revoked_reason text
);

CREATE INDEX user_sessions_user_active_idx ON user_sessions (user_id) WHERE revoked_at IS NULL;

CREATE TABLE audit_logs (
  id          uuid PRIMARY KEY,
  center_id   uuid,
  actor_id    uuid,
  action      text NOT NULL,
  entity      text NOT NULL,
  entity_id   uuid,
  meta        jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip          text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_center_time_idx ON audit_logs (center_id, created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity, entity_id);

-- The audit log is append-only.
CREATE FUNCTION audit_logs_block_changes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER audit_logs_no_update BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_block_changes();
