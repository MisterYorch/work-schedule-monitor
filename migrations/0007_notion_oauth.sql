-- 0007_notion_oauth.sql: Conexiones individuales de Notion OAuth para trabajadores
CREATE TABLE IF NOT EXISTS user_notion_connections (
  user_id TEXT PRIMARY KEY,
  notion_access_token TEXT NOT NULL,
  workspace_id TEXT,
  workspace_name TEXT,
  workspace_icon TEXT,
  bot_id TEXT,
  notion_user_id TEXT,
  matched_row_id TEXT,
  matched_row_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
