-- Requests to read a manuscript. Grant/deny tokens are emailed to the owner.
-- A download token is created only after approval.
CREATE TABLE IF NOT EXISTS paper_requests (
  id TEXT PRIMARY KEY,
  paper_id INTEGER NOT NULL,
  paper_title TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  grant_token TEXT NOT NULL UNIQUE,
  deny_token TEXT NOT NULL UNIQUE,
  download_token TEXT,
  download_expires INTEGER,
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);

CREATE INDEX IF NOT EXISTS paper_requests_lookup
  ON paper_requests (email, paper_id, created_at);
CREATE INDEX IF NOT EXISTS paper_requests_status
  ON paper_requests (status, created_at);
