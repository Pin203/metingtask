BEGIN;
CREATE SCHEMA IF NOT EXISTS meting;
CREATE TABLE IF NOT EXISTS meting.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) UNIQUE NOT NULL CHECK (email=lower(email)),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS meting.sessions (
  digest bytea PRIMARY KEY CHECK (octet_length(digest)=32),
  account_id uuid NOT NULL REFERENCES meting.accounts ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON meting.sessions(expires_at);
CREATE INDEX IF NOT EXISTS session_owner ON meting.sessions(account_id);
CREATE TABLE IF NOT EXISTS meting.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES meting.accounts ON DELETE CASCADE,
  title varchar(160) NOT NULL CHECK (length(trim(title))>0),
  body varchar(16000) NOT NULL CHECK (length(trim(body))>0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS note_owner ON meting.notes(account_id,created_at DESC);
ALTER TABLE meting.accounts ADD COLUMN IF NOT EXISTS verified_at timestamptz;
CREATE TABLE IF NOT EXISTS meting.account_tokens (
  account_id uuid NOT NULL REFERENCES meting.accounts ON DELETE CASCADE,
  purpose text NOT NULL CHECK(purpose IN ('verify','reset')),
  digest bytea NOT NULL UNIQUE CHECK(octet_length(digest)=32),
  expires_at timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,purpose)
);
ALTER TABLE meting.accounts ADD COLUMN IF NOT EXISTS google_subject text UNIQUE;
COMMIT;
