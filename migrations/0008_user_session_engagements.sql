-- 0008_user_session_engagements.sql: Multi-tenant weekly reports and Hub Central mapping
CREATE TABLE IF NOT EXISTS user_session_engagements (
  user_id TEXT NOT NULL,
  week_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  story_who TEXT,
  story_said TEXT,
  story_surprised TEXT,
  full_report TEXT,
  submitted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, week_key)
);

CREATE INDEX IF NOT EXISTS idx_user_engagements_user ON user_session_engagements(user_id);
