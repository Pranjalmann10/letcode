-- migrations/001_init.sql
-- Run once to set up the database schema.
-- On Render: connect via psql or run via your app on startup.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Users ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT        UNIQUE NOT NULL,
  password_hash TEXT       NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Submissions ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS submissions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES users(id) ON DELETE CASCADE,
  problem_id  TEXT        NOT NULL,
  language    TEXT        NOT NULL,
  code        TEXT        NOT NULL,
  verdict     TEXT        NOT NULL,   -- ACCEPTED | WRONG_ANSWER | etc.
  passed      INTEGER     NOT NULL DEFAULT 0,
  total       INTEGER     NOT NULL DEFAULT 0,
  results     JSONB       NOT NULL DEFAULT '[]',
  error       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS submissions_user_idx ON submissions(user_id);
CREATE INDEX IF NOT EXISTS submissions_problem_idx ON submissions(problem_id);
