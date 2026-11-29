-- Schema inicial para Work Schedule Monitor en Cloudflare D1

CREATE TABLE IF NOT EXISTS availability_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  checked_at TEXT NOT NULL,
  registration_open INTEGER NOT NULL,            -- 1: abierto, 0: cerrado
  period_complete INTEGER NOT NULL DEFAULT 0,   -- 1: completo, 0: incompleto
  collection_friday TEXT,
  marking_start TEXT,
  marking_end TEXT,
  days_until_deadline INTEGER,
  marked_slots INTEGER NOT NULL DEFAULT 0,
  missing_days TEXT,                             -- Array JSON stringificado e.g. '["18/11", "19/11"]'
  deadline_ect TEXT,                             -- Fecha/hora de cierre en hora Ecuador
  alert_sent INTEGER NOT NULL DEFAULT 0,         -- 1 si se disparó alerta a ntfy
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_snapshots_checked_at ON availability_snapshots(checked_at DESC);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
