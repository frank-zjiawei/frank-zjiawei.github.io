-- Clicks / in-page actions (papers opened, links, buttons).
CREATE TABLE IF NOT EXISTS clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  name TEXT NOT NULL,
  label TEXT,
  href TEXT,
  path TEXT,
  ts INTEGER NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions (id)
);

CREATE INDEX IF NOT EXISTS clicks_session ON clicks (session_id, ts);
CREATE INDEX IF NOT EXISTS clicks_name ON clicks (name);
CREATE INDEX IF NOT EXISTS clicks_ts ON clicks (ts DESC);
CREATE INDEX IF NOT EXISTS clicks_href ON clicks (href);
