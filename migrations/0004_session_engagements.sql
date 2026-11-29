-- Tabla para seguimiento y sincronización de Session Engagement con Notion
CREATE TABLE IF NOT EXISTS session_engagements (
  week_key TEXT PRIMARY KEY,
  column_name TEXT NOT NULL,
  prop_id TEXT,
  deadline_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  story_who TEXT,
  story_said TEXT,
  story_surprised TEXT,
  full_report TEXT,
  submitted_at TEXT,
  last_notified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
