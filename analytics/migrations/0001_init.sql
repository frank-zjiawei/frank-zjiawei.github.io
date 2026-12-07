-- One browser session. is_owner is set when the visitor claimed the
-- owner token on the portfolio site (localStorage flag).
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  is_owner INTEGER NOT NULL DEFAULT 0,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 0,
  referrer TEXT,
  locale TEXT,
  ua_hash TEXT,
  country TEXT
);

CREATE INDEX IF NOT EXISTS sessions_last_seen ON sessions (last_seen DESC);
CREATE INDEX IF NOT EXISTS sessions_is_owner ON sessions (is_owner);

-- Individual page views inside a session.
CREATE TABLE IF NOT EXISTS pageviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  path TEXT NOT NULL,
  title TEXT,
  referrer TEXT,
  locale TEXT,
  ts INTEGER NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions (id)
);

CREATE INDEX IF NOT EXISTS pageviews_session ON pageviews (session_id, ts);
CREATE INDEX IF NOT EXISTS pageviews_path ON pageviews (path);
CREATE INDEX IF NOT EXISTS pageviews_ts ON pageviews (ts DESC);
