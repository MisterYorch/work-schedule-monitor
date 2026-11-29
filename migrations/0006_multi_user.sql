-- 0006_multi_user.sql: Soporte multi-trabajador en user_sessions y reglas de disponibilidad individuales
ALTER TABLE user_sessions ADD COLUMN work_schedule_session_json TEXT;
ALTER TABLE user_sessions ADD COLUMN user_name TEXT;
ALTER TABLE user_sessions ADD COLUMN user_role TEXT;
ALTER TABLE user_sessions ADD COLUMN worker_id TEXT;

CREATE TABLE IF NOT EXISTS user_availability_rules (
  user_id TEXT PRIMARY KEY,
  rule_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
