ALTER TABLE wrapp.ww_users
  ADD COLUMN IF NOT EXISTS failed_login_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_failed_login_at timestamptz;

ALTER TABLE wrapp.ww_users DROP CONSTRAINT IF EXISTS ww_users_failed_attempts_chk;
ALTER TABLE wrapp.ww_users
  ADD CONSTRAINT ww_users_failed_attempts_chk CHECK (failed_login_attempts >= 0);

CREATE TABLE IF NOT EXISTS wrapp.ww_user_sessions (
  id               uuid PRIMARY KEY,
  user_id          uuid NOT NULL REFERENCES wrapp.ww_users (id) ON DELETE CASCADE,
  expires_at       timestamptz NOT NULL,
  signed_out_at    timestamptz,
  ip_address       text,
  user_agent       text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_accessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ww_user_sessions_user_idx
  ON wrapp.ww_user_sessions (user_id, created_at DESC);

INSERT INTO wrapp.ww_schema_migrations (version)
VALUES ('004_ww_user_sessions')
ON CONFLICT (version) DO NOTHING;
